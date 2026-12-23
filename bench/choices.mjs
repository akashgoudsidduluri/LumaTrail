// A constrained comparison for single-field lookups on the bundled synthetic pages.
// No site selectors or answer key. The quoted argument is supplied by the user.
// A choice is a label from the current observation. Duplicate labels require review.
export function candidates(data) {
  const goal = data.split(/\n/)[0].trim();
  const args = [...goal.matchAll(/"([^"\n]{1,80})"/g)];
  if (args.length !== 1) return null;
  const fields = [
    ...data.matchAll(
      /\[(\w+)\]\s+(?:searchbox|textbox|combobox)\s+"([^"\n]{1,80})"([^\n]*)/g,
    ),
  ]
    .filter(([, , , state]) => !/disabled|readonly|••••/.test(state))
    .map(([, ref, name]) => ({ ref, name }));
  if (
    !fields.length ||
    fields.length > 12 ||
    new Set(fields.map((f) => f.name)).size !== fields.length
  )
    return null;
  return { goal, value: args[0][1], fields };
}
export async function choose(messages, data, pick) {
  const task = candidates(data.split("<<<end-page-content ")[0]);
  const stop = [
    "done",
    { outcome: "partial", summary: "Unable to verify the lookup." },
  ];
  if (!task) return stop;
  const results = messages.filter((m) => m.role === "tool");
  if (results.length === 1) {
    if (
      /error:|unmet|uncertain|unknown delivery/i.test(
        JSON.stringify(results[0].content),
      )
    )
      return stop;
    return ["read", { format: "text" }];
  }
  if (results.length === 2) {
    // Limit this diagnostic to a single mutation. Require a visible result beyond field read-back.
    const result = JSON.stringify(results.at(-1).content);
    const evidence = result
      .split(/\\n/)
      .filter(
        (line) =>
          line.includes(task.value) &&
          !/(?:searchbox|textbox|combobox|target:|receipt|action:|set |error|value:)/i.test(
            line,
          ),
      );
    return evidence.length &&
      !/error:|unmet|uncertain|unknown delivery/i.test(result)
      ? [
          "done",
          {
            outcome: "success",
            summary: "The page returned a matching result.",
          },
        ]
      : stop;
  }
  if (results.length) return stop;
  const labels = task.fields.map((x) => x.name);
  const label = await pick(task.goal, labels);
  const field = task.fields.find((x) => x.name === label);
  return field
    ? ["set", { target: { ref: field.ref }, value: task.value }]
    : stop;
}
