import { useState, lazy, Suspense } from 'react'
import { Robot } from '@phosphor-icons/react'
import { usePreferences } from '../../context/PreferencesContext'
import './AssistantButton.css'

const Assistant = lazy(() => import('../Assistant/Assistant'))

export default function AssistantButton() {
  const { t } = usePreferences()
  const [showAssistant, setShowAssistant] = useState(false)

  return (
    <>
      <button
        onClick={() => setShowAssistant(true)}
        className="assistant-fab"
        aria-label={t('احكي مع كريم، مساعدك الذكي', 'Chat with Karim, your smart assistant')}
        title={t('كريم', 'Karim')}
      >
        <Robot size={28} weight="duotone" />
      </button>

      {showAssistant && (
        <Suspense fallback={null}>
          <Assistant onClose={() => setShowAssistant(false)} />
        </Suspense>
      )}
    </>
  )
}
