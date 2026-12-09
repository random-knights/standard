---
name: aieds-explain
description: How the receipt is computed: formulas, constants and sources.
disable-model-invocation: true
allowed-tools: 'Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/aieds.mjs" *)'
---

Print the explanation below exactly as written, with no commentary, no extra
formatting and no additions. It is generated from the AiEDs reference library
bundled with this plugin.

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/aieds.mjs" explain --session "${CLAUDE_SESSION_ID}"`
