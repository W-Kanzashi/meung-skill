# Routing

Which model each role goes to. These tables describe the package owner's providers; change them by editing this file in the `meung-skill` repo.

## By role

| Role             | First choice                        | Fallback            |
| ---------------- | ----------------------------------- | ------------------- |
| `implementation` | Gemini 4 Neon                       | Claude Opus 5.5     |
| `design`         | Gemini 4 Neon                       | Claude Opus 5.5     |
| `review`         | See the [review chain](#review-chain) |                   |
| `test`           | GLM 5.3 Flash                       | DeepSeek V4.1 Flash |
| `research`       | Claude Sonnet 5.5                   | Gemini 4 Neon       |
| `general`        | Claude Sonnet 5.5                   | DeepSeek V4.1 Flash |

## Targets

Pass these as `target` to `delegate_task`:

| Model               | `providerInstanceId` | `model`                           | `options`                 |
| ------------------- | -------------------- | --------------------------------- | ------------------------- |
| GLM 5.3             | `opencode`           | `opencode-go/glm-5.3`             | `variant: "high"`         |
| GLM 5.3 Flash       | `opencode`           | `opencode-go/glm-5.3-flash`       | `variant: "high"`         |
| DeepSeek V4.1 Flash | `opencode`           | `opencode-go/deepseek-v4.1-flash` | `variant: "high"`         |
| Claude Opus 5.5     | `antigravity`        | `claude-opus-5-5`                 | `thought_level: "medium"` |
| Claude Opus 5.5     | `claudeAgent`        | `claude-opus-5-5`                 | `effort: "medium"`        |
| Claude Sonnet 5.5   | `claudeAgent`        | `claude-sonnet-5-5`               | model default             |
| Gemini 4 Neon       | `antigravity`        | `gemini-4-neon`                   | `thought_level: "medium"` |

A model with two rows has two targets. Try them in table order. The second target is the same model, so it is not a fallback.

## Review chain

Take the first available model whose family is outside every author's:

- Sensitive change: Gemini 4 Neon, then Claude Opus 5.5, then GLM 5.3, then GLM 5.3 Flash, then DeepSeek V4.1 Flash.
- Other change: GLM 5.3 Flash, then DeepSeek V4.1 Flash.
