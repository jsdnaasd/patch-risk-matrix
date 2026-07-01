# Patch Risk Matrix

Patch Risk Matrix is a small CLI and browser demo for reviewing diffs produced by autonomous coding agents. It does not call an LLM. It parses a unified diff, scores deterministic risk signals, and turns the result into a review checklist that a maintainer can use before merging an agent-authored pull request.

中文说明：Patch Risk Matrix 是一个用于审查 AI 编码代理生成补丁的小工具。它不会调用大模型，而是解析 unified diff，根据确定性规则给出风险分数、风险原因和人工审查清单。

## What is implemented

- A zero-dependency Node.js CLI that reads a diff from a file, stdin, or the current Git repository.
- A unified diff parser that extracts changed files, hunks, additions, deletions, and added/deleted lines.
- A deterministic scoring engine for risky paths, large churn, missing test changes, shell execution, possible secrets, HTML injection, dangerous shell idioms, data changes, and unfinished markers.
- JSON, Markdown, and HTML report output.
- A static browser demo that can run on GitHub Pages.
- Node test coverage for the parser and core scoring signals.

中文说明：当前实现包括 Node.js 命令行工具、diff 解析器、风险评分规则、三种报告格式、可部署到 GitHub Pages 的静态页面，以及针对核心逻辑的测试。

## Architecture

```text
bin/patch-risk-matrix.js  -> CLI argument parsing and input/output
src/diffParser.js         -> unified diff parser and path helpers
src/riskEngine.js         -> deterministic risk rules and checklist builder
src/reporters.js          -> Markdown and HTML report rendering
assets/app.js             -> browser demo controller
index.html                -> GitHub Pages demo shell
test/                     -> node:test verification
```

The design keeps parsing, scoring, and rendering separate. The scoring engine receives parsed diff data and returns a plain object with score, level, findings, changed files, and checklist items. That makes the rules easy to test and replace.

中文说明：架构把输入解析、风险评分和报告渲染拆开。评分引擎只接收结构化 diff 数据并返回普通对象，因此规则可以单独测试，也方便以后替换或扩展。

## How to run

Use Node.js 20 or newer.

```bash
npm test
node ./bin/patch-risk-matrix.js --diff samples/agent_patch.diff --format markdown
node ./bin/patch-risk-matrix.js --diff samples/agent_patch.diff --format json
node ./bin/patch-risk-matrix.js --diff samples/agent_patch.diff --format html --out report.html
git diff HEAD~1 | node ./bin/patch-risk-matrix.js --stdin --format markdown
```

The browser demo can be opened directly through `index.html` or served with any static file server.

中文说明：需要 Node.js 20 或更新版本。可以读取示例 diff、stdin，或者在 Git 仓库中直接读取当前变更。浏览器演示页面是静态文件，可以直接打开或用静态服务器访问。

## Verification / tests

```bash
npm test
npm run check
```

Expected verification:

- Parser tests confirm file counts and added/deleted line extraction.
- Engine tests confirm detection for missing tests, shell execution, possible secrets, and source-plus-test changes.
- `npm run check` runs tests and generates a JSON report from the sample diff.

中文说明：测试覆盖 diff 解析和关键风险规则。`npm run check` 会先跑测试，再用示例 diff 生成 JSON 报告，便于确认 CLI 可以正常工作。

## Known limitations

- The score is heuristic, not a security guarantee.
- It only understands unified diff text; it does not inspect the full repository graph.
- It cannot prove whether a test meaningfully covers the changed behavior.
- The secret detector is intentionally simple and may produce false positives or miss encoded credentials.
- Generated files and vendored code are not automatically ignored yet.

中文说明：当前分数只是启发式判断，不等于安全结论。工具只分析 diff 文本，不读取完整仓库上下文，也无法证明测试是否真正覆盖了行为变化。

## Roadmap

- Add a repository-aware mode that can read ownership files and default test commands.
- Add configurable rule weights through a project policy file.
- Add SARIF output for code scanning workflows.
- Add generated-file and vendored-file suppression rules.

中文说明：后续计划包括仓库上下文模式、可配置规则权重、SARIF 输出，以及对生成文件和 vendored 代码的抑制规则。

## Trend direction

The project is inspired by the rise of autonomous coding agents that open or update pull requests. As these tools become common in development workflows, maintainers need small deterministic checks that explain where a generated patch deserves extra human attention.

中文说明：这个项目关注的是自主编码代理进入 Pull Request 工作流后的审查问题。与其只看最终代码是否能运行，维护者还需要快速知道哪些变更最值得人工重点检查。
