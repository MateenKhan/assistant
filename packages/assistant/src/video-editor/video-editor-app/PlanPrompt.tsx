import { useGateStore } from '../cutting-room/host/account';
import { editorHost } from '../cutting-room/host/current';

export function PlanPrompt(): JSX.Element | null {
  const gate = useGateStore((state) => state.prompt?.gate ?? null);
  const hide = useGateStore((state) => state.hide);
  const Prompt = editorHost().plan.Prompt;
  return Prompt ? <Prompt gate={gate} close={hide} /> : null;
}
