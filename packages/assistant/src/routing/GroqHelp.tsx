export function GroqHelp({ model, problem }: { model: string; problem: string }) {
  const project = problem.includes('model_permission_blocked_project');
  const org = problem.includes('model_permission_blocked_org');
  return (
    <>
      {!project && <li>Check that <bdi>{model || 'this model'}</bdi> is allowed in <a href="https://console.groq.com/settings/limits" target="_blank" rel="noreferrer">Organization limits ↗</a>.</li>}
      {!org && <li>Check <a href="https://console.groq.com/settings/project/limits" target="_blank" rel="noreferrer">Project limits ↗</a> too. A project can restrict models further.</li>}
      <li>If all models fail, try the same model in <a href="https://console.groq.com/playground" target="_blank" rel="noreferrer">Groq Playground ↗</a> with the same project. Share only the error code with support, never the key.</li>
      <li>Compare the error code with <a href="https://console.groq.com/docs/model-permissions" target="_blank" rel="noreferrer">Model permissions ↗</a> · <a href="https://console.groq.com/docs/errors" target="_blank" rel="noreferrer">Error guide ↗</a></li>
    </>
  );
}
