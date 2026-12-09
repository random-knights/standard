---
name: aieds-account-reset
description: Reset your running total on this computer to zero. Asks first.
disable-model-invocation: true
allowed-tools: 'Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/aieds.mjs" *)'
---

This wipes the AiEDs account total kept on this computer, and it cannot be
undone. Nothing has been reset yet. The total as it stands now is below.

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/aieds.mjs" account`

Do these steps in order, with no other commentary:

1. Print the total above exactly as written.
2. Ask the user one question: "Reset this total to zero? It can't be undone. (yes or no)"
3. Stop and wait for their answer. Do not run anything before they answer.
4. Only if their answer is a clear yes, run this one command with the Bash tool
   and print its output exactly as written:
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/aieds.mjs" account reset`
5. For any other answer, say "Left your total as it is." and run nothing.
