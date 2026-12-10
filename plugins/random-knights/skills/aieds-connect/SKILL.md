---
name: aieds-connect
description: Send your receipts to your own reports page. Shows what is sent and asks first.
disable-model-invocation: true
allowed-tools: 'Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/aieds.mjs" *)'
---

Below is what connecting sends, and whether this computer is already
connected. Nothing has been sent and no sign-in has started.

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/aieds.mjs" connect --consent`

Follow these steps in order, with no other commentary:

1. Print the text above exactly as written.
2. If it says this device is already connected, stop there.
3. Ask: "Connect this computer to your Random Knights account? (yes or no)"
   and wait for the answer.
4. Only if their answer is a clear yes, run this with the Bash tool and print
   its output exactly, so they can see the link and the code:

   `node "${CLAUDE_PLUGIN_ROOT}/scripts/aieds.mjs" connect --start --open`

5. If that printed a link, tell them to open it, sign in and press Approve.
   Then run this with the Bash tool, with a timeout of 600000 ms, and print
   its output exactly:

   `node "${CLAUDE_PLUGIN_ROOT}/scripts/aieds.mjs" connect --finish`

6. For any other answer, say "Nothing was connected." and run nothing.
