# packages/agent — Research Notes

`@mariozechner/pi-agent-core` 是建立在 `pi-ai` 之上的有状态 Agent 运行时。它把"流式 LLM 调用"包装成一个可订阅事件的循环，处理工具协议、对话状态和并发执行。整个包大约 1900 行 TypeScript，核心由 4 个文件构成：`types.ts`（协议）、`agent-loop.ts`（纯函数循环）、`agent.ts`（有状态外壳）、`proxy.ts`（HTTP 透传）。

## §3.1 Tool 协议

### Plain-English summary

Agent 的 Tool 是一个对象，扩展自 pi-ai 的 `Tool<TParameters>`，再加三个东西：UI 用的 `label`、可选的 `prepareArguments`（在 schema 校验前修饰原始参数）、以及 `execute(toolCallId, params, signal, onUpdate)` 异步函数。execute 必须返回 `AgentToolResult<T>`，里面有给模型看的 `content`（text/image 数组）和给日志/UI 看的 `details`。失败时 **抛异常**，绝不要把错误塞进 content——loop 会把抛出的 Error 转成 `isError: true` 的 toolResult 反馈给 LLM。

注册方式很简单：把 tools 放进 `AgentState.tools` 数组。每次 LLM 调用前，loop 会快照 `context.tools` 一份。运行时 `prepareToolCall` 按 `toolCall.name` 在数组里 `find`，找不到就立即返回错误结果（`Tool ${name} not found`）。找到后依次走：`prepareArguments` → `validateToolArguments`（pi-ai 的 typebox 校验）→ `beforeToolCall` 钩子（可返回 `{ block: true, reason }`）→ `execute`。

`onUpdate` 回调让长任务流式回报进度，每次调用都会发一个 `tool_execution_update` 事件——但 loop 内部用 `updateEvents` 数组收集这些 emit 的 promise，然后 `await Promise.all`，确保 update 事件不会乱序出现在 `tool_execution_end` 之后。

### SourceLink targets

1. file: `packages/agent/src/types.ts` | lines: 281-307 | caption: "AgentTool, AgentToolResult, AgentToolUpdateCallback definitions"
2. file: `packages/agent/src/agent-loop.ts` | lines: 472-522 | caption: "prepareToolCall: lookup by name, prepareArguments, validate, beforeToolCall hook"
3. file: `packages/agent/src/agent-loop.ts` | lines: 524-559 | caption: "executePreparedToolCall: invoke execute(), collect onUpdate events, catch thrown errors"

### Mermaid diagram

```mermaid
flowchart LR
    A[AssistantMessage<br/>toolCall block] --> B{Find tool<br/>by name}
    B -->|not found| E1[immediate error<br/>Tool not found]
    B -->|found| C[prepareArguments]
    C --> D[validateToolArguments<br/>typebox schema]
    D -->|invalid| E2[immediate error<br/>thrown msg]
    D -->|valid| F{beforeToolCall}
    F -->|block:true| E3[immediate error<br/>reason]
    F -->|pass| G[execute<br/>id, params, signal, onUpdate]
    G -->|throw| E4[error result<br/>isError:true]
    G -->|return| H[afterToolCall<br/>override merge]
    H --> I[ToolResultMessage<br/>back to LLM]
    E1 --> I
    E2 --> I
    E3 --> I
    E4 --> H
```

### Quiz question

**Q:** 如果你的 `execute` 函数检测到文件不存在，应该返回 `{ content: [{type:"text", text:"file not found"}] }` 还是 `throw new Error("file not found")`？两者对 LLM 的可见行为有什么区别？

**A:** 必须 `throw`。返回普通 content 会被当成成功结果（`isError: false`），LLM 会以为工具正常执行；抛异常时 loop 在 `executePreparedToolCall` 的 catch 里把它转成 `isError: true` 的 toolResult，模型看到的是带错误标记的反馈，会触发重试或换路径的行为。

## §3.2 执行循环

### Plain-English summary

`runAgentLoop` 是真正的执行入口（`agentLoop`/`agentLoopContinue` 只是把它包成 EventStream）。它把 prompt 数组追加到 context，发 `agent_start` + `turn_start`，然后进入双层 while：

**外层** while(true) 用来处理 followUp（agent 本来要停，但队列里还有消息就再起一轮）。**内层** while(`hasMoreToolCalls || pendingMessages.length > 0`) 是 turn 循环：先把 pending（steering）注入成 user message，再 `streamAssistantResponse` 流式拉一条 assistant 消息。如果 `stopReason` 是 error/aborted，立刻发 `turn_end` + `agent_end` 退出；否则筛出 `toolCall` content，没有就退内层、有就执行。

工具执行有 `sequential`（一个一个跑）和 `parallel`（默认）两种模式。parallel 模式 **preflight 串行、execute 并行、结果回收按 assistant 源顺序**——先按顺序对每个 toolCall 跑 `prepareToolCall`（依次发 `tool_execution_start`），把通过的塞进 `runnableCalls`，再统一启动 `execution` promise，最后按数组顺序 `await` 它们，发 `tool_execution_end` 和 `message_start/end`（toolResult）。这样并发执行但事件流仍然有序。

每次 turn 结束发 `turn_end`，再问一遍 `getSteeringMessages`——队列有东西就继续内层；都空了才出内层去问 followUp。

### SourceLink targets

1. file: `packages/agent/src/agent-loop.ts` | lines: 155-232 | caption: "runLoop: outer follow-up loop + inner turn loop, steering injection, error short-circuit"
2. file: `packages/agent/src/agent-loop.ts` | lines: 238-331 | caption: "streamAssistantResponse: transformContext → convertToLlm → streamFn → emit message_start/update/end"
3. file: `packages/agent/src/agent-loop.ts` | lines: 390-438 | caption: "executeToolCallsParallel: sequential preflight, concurrent execute, source-ordered finalize"

### Mermaid diagram

```mermaid
sequenceDiagram
    participant U as User
    participant A as Agent
    participant L as runLoop
    participant LLM as streamFn (LLM)
    participant T as Tool.execute

    U->>A: prompt("...")
    A->>L: runAgentLoop(prompts, ctx, cfg)
    L-->>A: agent_start, turn_start, message_start/end (user)
    loop Until no toolCalls and no queued msgs
        L->>LLM: streamSimple(model, llmCtx, opts)
        LLM-->>L: start, text_delta..., done
        L-->>A: message_start, message_update*, message_end
        alt assistant has toolCall
            L->>L: preflight (prepareToolCall)
            L-->>A: tool_execution_start (per call)
            par parallel mode
                L->>T: execute(id, args, signal, onUpdate)
                T-->>L: result (or throw)
            end
            L->>L: afterToolCall hook (merge)
            L-->>A: tool_execution_end, message_start/end (toolResult)
            L-->>A: turn_end (with toolResults)
        else stopReason stop
            L-->>A: turn_end (toolResults: [])
        end
        L->>A: getSteeringMessages?
    end
    L->>A: getFollowUpMessages?
    L-->>A: agent_end (messages)
    A-->>U: prompt() resolves
```

### Quiz question

**Q:** `parallel` 模式下，如果 assistant 一条消息里同时调用 `read_file(a)` 和 `read_file(b)`，但 `b` 先返回，UI 收到的 `tool_execution_end` 顺序是什么？为什么？

**A:** 仍然是先 `a` 后 `b`。看 `executeToolCallsParallel`：preflight 阶段 `runnableCalls` 是按 toolCalls 数组顺序 push 的；启动并发后用 `for (const running of runningCalls) { await running.execution }` 串行 await——即使 `b` 的 promise 先 settle，循环会卡在 `a.execution` 直到它返回，再发 `tool_execution_end(a)` → `tool_execution_end(b)`。这保证了事件流和 LLM 看到的 toolResult 顺序与 assistant 源顺序一致。

## §3.3 状态管理

### Plain-English summary

`Agent` 类是 `agent-loop.ts` 上面的有状态外壳，关心三件事：**transcript（消息历史）**、**run lifecycle（活动运行）**、**queues（steering / followUp）**。

`AgentState` 由 `createMutableAgentState` 创建。`tools` 和 `messages` 用 getter/setter——给 `state.messages = [...]` 时会 `slice()` 复制顶层数组，但内部 push 仍然是直接改数组。运行时只读字段：`isStreaming`、`streamingMessage`（当前流式 partial）、`pendingToolCalls`（Set，每次 tool_execution_start/_end 时**整体替换 Set**而非 mutate，便于响应式 UI 检测）、`errorMessage`。

每次 `prompt()` / `continue()` 都进 `runWithLifecycle`：建一个 `AbortController`、置 `isStreaming = true`、跑 executor。失败的话 `handleRunFailure` 不让异常冒泡，而是塞一条 `stopReason: "aborted" | "error"` 的 assistant 消息到 transcript，发一个 `agent_end`，让 UI 看到结构化的失败。`finally` 调用 `finishRun()` 清理 `isStreaming`、`streamingMessage`、`pendingToolCalls`，resolve `activeRun.promise`。

`abort()` 触发 controller；`waitForIdle()` 返回 activeRun.promise——注意它是在所有 awaited `agent_end` 监听器之后才 resolve（`processEvents` 里 `for...of listeners` 串行 await）。`reset()` 清掉 messages + 运行时 + 两个 queue。Steering / FollowUp 两个 `PendingMessageQueue` 支持 `one-at-a-time` 和 `all` 两种 drain 模式，分别在每个 turn_end 后和外层循环空转时被询问。

### SourceLink targets

1. file: `packages/agent/src/agent.ts` | lines: 64-91 | caption: "createMutableAgentState: array slice on assignment, readonly runtime fields"
2. file: `packages/agent/src/agent.ts` | lines: 434-482 | caption: "runWithLifecycle + handleRunFailure + finishRun: AbortController, error→message conversion, cleanup"
3. file: `packages/agent/src/agent.ts` | lines: 491-538 | caption: "processEvents: state reduction per event type, awaited listener fan-out"

### Mermaid diagram

```mermaid
stateDiagram-v2
    [*] --> Idle: new Agent()
    Idle --> Streaming: prompt() / continue()
    Streaming --> Streaming: message_update<br/>(streamingMessage = partial)
    Streaming --> ToolRunning: tool_execution_start<br/>(pendingToolCalls += id)
    ToolRunning --> ToolRunning: tool_execution_update
    ToolRunning --> Streaming: tool_execution_end<br/>(pendingToolCalls -= id)
    Streaming --> Streaming: turn_end<br/>(check steering queue)
    Streaming --> Failed: throw / abort()
    Failed --> Settling: handleRunFailure<br/>push error assistant msg<br/>emit agent_end
    Streaming --> Settling: agent_end emitted
    Settling --> Idle: finishRun()<br/>isStreaming=false<br/>activeRun.resolve()
    Idle --> Idle: reset()<br/>clears messages + queues
```

### Quiz question

**Q:** 调用 `agent.abort()` 之后立刻 `await agent.waitForIdle()`，这个 promise 什么时候 resolve？此时 `agent.state.messages` 的最后一条是什么？

**A:** `waitForIdle()` 返回的是 `activeRun.promise`，在 `runWithLifecycle` 的 `finally { finishRun() }` 里被 resolve——也就是说要等到 (1) `streamFn` 因为 signal 抛出/返回 aborted 消息，(2) `handleRunFailure` 把一条 `stopReason: "aborted"`、带 `errorMessage` 的 assistant 消息 push 到 `_state.messages`，(3) 所有订阅了 `agent_end` 的 await 监听器跑完，(4) `finishRun()` 清完运行时状态。Resolve 时 messages 最后一条就是那条 aborted assistant 消息（content 是空 text，stopReason="aborted"），UI 可以据此显示"已取消"。
