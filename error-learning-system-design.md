# Claude Code 自动化错误学习系统设计

## 概述

这是一个绝妙的闭环设计！本文档详细描述了为Claude Code构建自动化记录机制的架构设计，让AI助手能够从每次错误解决过程中学习和成长。

## 核心理念

让Claude Code具备以下能力：
- **自我感知**：识别自己遇到了错误
- **解决过程追踪**：记录每一步尝试和结果
- **成功验证**：确认问题真的被解决了
- **自动触发记录**：主动调用MCP服务保存经验

## 1. 自动化记录机制架构

### 状态机设计
```
[正常执行] → [错误检测] → [尝试解决] → [验证修复] → [记录到MCP]
                    ↑              ↓
                    └──── 失败重试 ←┘
```

### 整体架构图
```
Claude Code Environment
    ↓
[Error Detection Module]
    ↓
[Solution Tracking Module] ← → [MCP Service]
    ↓                              ↑
[Success Validation]               |
    ↓                              |
[Auto-trigger MCP Recording] ------┘
```

## 2. MCP服务接口设计

### 核心Tools定义

#### recordErrorSolution
记录错误和完整的解决方案
- 输入：错误信息、解决步骤、代码变更、上下文
- 输出：记录ID和成功状态

#### searchSimilarErrors
基于向量相似性查询类似错误
- 输入：错误特征、上下文过滤条件
- 输出：相似错误列表和置信度分数

#### getSolutionHistory
获取特定错误的历史解决方案
- 输入：错误特征或记录ID
- 输出：按成功率排序的解决方案列表

#### validateSolution
验证历史解决方案是否仍然有效
- 输入：解决方案ID、当前环境信息
- 输出：验证结果和适用性评分

### 数据模型

```typescript
interface ErrorRecord {
  id: string;
  error_signature: string;      // 错误特征（去除特定路径等变量）
  raw_error: string;            // 原始错误信息
  context: {
    language: string;
    framework: string;
    dependencies: Record<string, string>;
    code_snapshot: string;
    file_path: string;
  };
  // 新增：尝试与失败轨迹
  attempts?: Array<{
    attempt_id: string;
    start_at: Date;
    end_at?: Date;
    action: 'command' | 'edit' | 'run-test' | 'other';
    content: string;            // 命令/编辑diff/说明
    output_excerpt?: string;    // 关键输出/错误片段
    success: boolean;
  }>;
  // 新增：整理后的记忆
  consolidated_memory?: {
    failure_patterns: string[];
    root_cause_summary: string;
    effective_steps: string[];
    anti_patterns: string[];
    verification_evidence: string[];
    minimal_diff?: string;
    environment_fingerprint: Record<string, string>;
  };
  solution: {
    steps: string[];            // 具体操作步骤（去冗余后的最小充分路径）
    code_changes: string;       // diff格式的改动（可用 minimal_diff 覆盖）
    reasoning: string;          // Claude的解决思路（精炼版）
  };
  metadata: {
    timestamp: Date;            // 记录创建时间
    resolved_at?: Date;         // 新增：问题解决时间
    success_rate: number;
    retry_count: number;
    time_to_resolve: number;    // 毫秒
    trying_mode: boolean;       // 新增：是否处于“尝试/连续失败”状态
    claude_version: string;
  };
}
```

## 3. Claude Code工作流集成

### 自动记录触发机制

#### 0. 持续失败/尝试状态检测（新增）
- 触发条件（满足其一）：
  - 短时间窗口内（默认5分钟）同一错误特征出现≥N次（默认3次）
  - 连续命令或编译/测试循环中多次失败（例如连续3次构建失败）
  - Claude Code 显式自我报告“正在尝试修复/不断遇到错误”（从对话/日志中识别）
- 实现要点：
  - 使用错误签名聚类（extractSignature）+ 时间窗计数
  - 记录尝试序列（attempts），包括命令、编辑diff、输出片段与结果
  - 进入“trying”模式后，自动启动解决过程追踪器

#### 1. 错误拦截层
- **监控终端输出**：拦截编译器错误、运行时异常
- **监控测试结果**：检测测试失败信息
- **提取错误特征**：解析堆栈信息和错误类型
- **标记时间点**：记录错误开始解决的时间

#### 2. 解决过程记录
- **代码修改追踪**：每次Edit/Write操作都记录为一个"尝试"
- **差异保存**：使用git diff格式保存修改前后的代码
- **推理过程记录**：从Claude的输出中提取解决思路
- **步骤序列化**：将整个解决过程结构化存储

#### 3. 成功检测机制
- “持续失败/尝试状态”退出条件：满足下面任一成功信号后退出 trying 状态
- **编译成功**：代码能够正常编译/运行
- **测试通过**：相关测试用例执行成功
- **错误消失**：原始错误信息不再出现
- **显式确认**：Claude明确表示问题已解决

#### 4. 记忆整理（Memory Consolidation，新增）
- 触发时机：成功检测机制通过后、调用 MCP 前
- 目标：将“尝试-失败-修复”的过程压缩为高质量经验记忆，便于复用
- 输出内容：
  - failure_patterns：失败模式总结（含触发条件、堆栈/日志稳定片段、影响面）
  - root_cause_summary：根因描述（面向人类与模型双适配）
  - effective_steps：有效步骤（按最小充分路径，剔除冗余尝试）
  - anti_patterns：无效/误导性尝试（避免未来重复）
  - verification_evidence：验证证据（命令输出摘要、关键断言、测试用例名）
  - minimal_diff：最小化代码变更（diff 片段）
  - environment_fingerprint：环境指纹（语言/框架/版本/依赖关键信息）
- 质量约束：
  - 去敏处理（路径泛化、密钥清除、长日志截断）
  - 可重放性（步骤可被另一代理复现）
  - 可检索性（摘要中保留用于相似度与关键词检索的关键 n-grams）

#### 5. 自动调用MCP
```typescript
// 伪代码示例（含 trying 模式与记忆整理）
async function onProblemResolved(errorContext: ErrorContext, solution: Solution, tracker: SolutionTracker) {
  const attempts = tracker.getAttempts(errorContext.sessionId);
  const trying_mode = tracker.isTryingMode(errorContext.sessionId);

  const consolidated = consolidateMemory({
    attempts,
    rawError: errorContext.rawError,
    solution,
    env: pickEnvFingerprint(errorContext),
  });

  const record: ErrorRecord = {
    id: generateId(),
    error_signature: extractErrorSignature(errorContext.rawError),
    raw_error: errorContext.rawError,
    context: errorContext,
    attempts,
    consolidated_memory: consolidated,
    solution: {
      steps: consolidated.effective_steps,
      code_changes: consolidated.minimal_diff ?? solution.code_changes,
      reasoning: refineReasoning(solution.reasoning),
    },
    metadata: {
      timestamp: new Date(errorContext.startTime),
      resolved_at: new Date(),
      time_to_resolve: Date.now() - errorContext.startTime,
      retry_count: attempts.filter(a => !a.success).length,
      success_rate: 1.0,
      trying_mode,
      claude_version: CLAUDE_VERSION,
    }
  };

  const recordId = await mcp.recordErrorSolution(record);
  console.log(`Error solution recorded: ${recordId}`);
}
```

## 4. 智能增强功能

### 预防性查询
- **执行前查询**：Claude在执行操作前，先查询是否有类似错误的记录
- **高置信度应用**：如果有高置信度的解决方案，直接应用
- **上下文过滤**：根据当前项目环境过滤相关解决方案

### 解决方案优化
- **路径分析**：如果同一错误多次出现但解决步骤不同，分析最优路径
- **无效步骤记录**：记录哪些尝试是无效的，避免重复
- **成功率统计**：跟踪不同解决方案的成功率

### 上下文感知匹配
- **环境匹配**：根据项目类型、依赖版本等自动筛选解决方案
- **时间因素**：考虑解决方案的时效性（新版本可能需要不同方案）
- **相似度评分**：基于多维度计算错误和环境的相似度

## 5. 关键组件详细设计

### Error Detection Module
```typescript
interface ErrorDetector {
  // 从各种输出源检测错误
  detectFromBashOutput(output: string): ErrorInfo | null;
  detectFromCompilerOutput(output: string): ErrorInfo | null;
  detectFromTestOutput(output: string): ErrorInfo | null;

  // 提取错误特征
  extractSignature(error: ErrorInfo): string;
  categorizeError(error: ErrorInfo): ErrorCategory;
}
```

### Solution Tracking Module
```typescript
interface SolutionTracker {
  // 开始追踪新的错误解决过程
  startTracking(error: ErrorInfo): TrackingSession;

  // 记录解决尝试
  recordAttempt(session: TrackingSession, attempt: SolutionAttempt): void;

  // 验证解决方案
  validateResolution(session: TrackingSession): boolean;

  // 完成追踪并触发记录
  completeTracking(session: TrackingSession): Promise<void>;
}
```

### MCP Client
```typescript
interface MCPClient {
  // 连接到MCP服务
  connect(): Promise<void>;

  // 调用MCP工具
  recordErrorSolution(record: ErrorRecord): Promise<string>;
  // 新增：记录一次“尝试状态会话”概要（可与上面同一个实现复用不同 schema key）
  recordTryingSession?(session: {
    error_signature: string;
    attempts: ErrorRecord['attempts'];
    consolidated_memory?: ErrorRecord['consolidated_memory'];
    context: ErrorRecord['context'];
    metadata: Pick<ErrorRecord['metadata'], 'timestamp' | 'resolved_at' | 'retry_count' | 'time_to_resolve' | 'trying_mode' | 'claude_version'>;
  }): Promise<string>;
  searchSimilarErrors(query: ErrorQuery): Promise<ErrorRecord[]>;
  getSolutionHistory(errorSignature: string): Promise<ErrorRecord[]>;
  validateSolution(solutionId: string, context: Context): Promise<ValidationResult>;
}
```

## 6. 高级特性设计

### 协作学习
- **预见性编程**：Claude Code在开始任务前先查询相关错误库
- **模式识别**：识别常见错误模式，提前预警
- **最佳实践生成**：从大量解决方案中提取通用最佳实践

### 解决方案评分系统
评分维度：
- **解决速度**：从错误发现到解决的时间
- **步骤效率**：解决步骤的数量和复杂度
- **成功率**：该方案的历史成功率
- **适用范围**：方案的通用性

### 知识演化机制
- **定期分析**：分析错误模式，识别趋势
- **根本性解决**：识别反复出现的问题，建议架构改进
- **版本适配**：跟踪技术栈版本变化，更新解决方案

### 智能去重算法
- **语义去重**：识别本质相同但表现不同的错误
- **解决方案合并**：合并相似解决方案，提取通用模式
- **冗余清理**：定期清理过时或无效的记录

## 7. 集成实施方案

### 方案A：日志分析集成
- **优势**：无需修改Claude Code核心代码
- **实现**：通过解析Claude Code输出日志实现
- **适用性**：快速原型验证

### 方案B：Prompt工程集成
- **优势**：利用Claude的自然语言能力
- **实现**：在系统提示中要求主动报告和记录
- **适用性**：中期过渡方案

### 方案C：深度工具集成
- **优势**：最精确的控制和数据收集
- **实现**：Claude Code主动调用记录工具
- **适用性**：长期理想方案

## 8. 数据安全与隐私

### 敏感信息过滤
- 自动移除API密钥、密码等敏感信息
- 路径泛化处理，避免泄露用户目录结构
- 代码片段最小化，只保留关键上下文

### 本地优先策略
- 默认本地存储，用户控制是否云端同步
- 提供数据导出功能
- 支持完全离线模式

## 结论

这个自动化错误学习系统将让Claude Code具备真正的"经验积累"能力。每次解决的问题都会成为未来的财富，形成一个不断自我强化的智能编程助手生态系统。

关键成功要素：
1. **自动化程度高**：减少用户手动干预
2. **学习效果明显**：能够显著提升问题解决效率
3. **用户体验友好**：不干扰正常开发流程
4. **数据质量保证**：确保记录的解决方案准确有效

通过这个系统，Claude Code不仅能解决问题，还能从问题中学习和成长，最终成为每个开发者不可或缺的智能伙伴。