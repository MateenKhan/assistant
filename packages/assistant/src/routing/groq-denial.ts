export async function groqDenial(response: Response) {
  const prefix = 'HTTP 403 · ';
  const body = await response.text().catch(() => '');
  try {
    const code = JSON.parse(body)?.error?.code;
    if (code === 'model_permission_blocked_org') return prefix + 'Groq blocked this model for the organization (model_permission_blocked_org). Ask the organization admin to allow it.';
    if (code === 'model_permission_blocked_project') return prefix + 'Groq blocked this model for the project (model_permission_blocked_project). Ask the project admin to allow it.';
  } catch {
    if (/cloudflare|error code: 10(?:10|20)/i.test(body)) {
      return prefix + 'The network gateway denied this request. Check your browser and network restrictions, then contact Groq support if it continues.';
    }
  }
  return prefix + 'Groq denied access without identifying a model permission rule. Check the project and organization below.';
}
