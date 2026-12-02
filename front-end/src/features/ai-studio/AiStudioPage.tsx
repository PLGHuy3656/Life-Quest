import { FoxAiStudioWorkspace } from './FoxAiStudioWorkspace'

/**
 * Compatible internal deep-link fallback route (/ai-studio).
 * Primary entry is the Fox AI Studio overlay launched from FoxCompanionRail.
 */
export function AiStudioPage() {
  return <FoxAiStudioWorkspace mode="page" />
}
