import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { X, PaperPlaneRight, Robot, User } from '@phosphor-icons/react'
import { usePreferences } from '../../context/PreferencesContext'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import { assistantApi, type AssistantPendingAction } from '../../lib/endpoints'
import { errorMessage } from '../../lib/api'
import { formatPrice } from '../../lib/format'
import './Assistant.css'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
}

interface Props {
  onClose: () => void
}

export default function Assistant({ onClose }: Props) {
  const { t } = usePreferences()
  const { notify } = useToast()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '0',
      role: 'assistant',
      content: t('مرحباً! أنا مساعدك الذكي. كيف بقدر ساعدك اليوم؟', 'Hello! I am your smart assistant. How can I help you today?'),
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  // الطلب اللي جهّزه المساعد وبانتظار زر «تأكيد» (بيصلح 10 دقايق بس)
  const [pending, setPending] = useState<AssistantPendingAction | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, pending])

  const addAssistantMessage = (content: string) =>
    setMessages((prev) => [...prev, { id: `${Date.now()}-a`, role: 'assistant', content }])

  const sendMessage = async () => {
    const text = input.trim()
    if (!text || loading) return

    // السيرفر ما بيحفظ المحادثة: منبعتله آخر الرسائل (بدون رسالة الترحيب)
    const history = messages.slice(1).slice(-10).map((m) => ({ role: m.role, content: m.content }))

    setMessages((prev) => [...prev, { id: `${Date.now()}-u`, role: 'user', content: text }])
    setInput('')
    setLoading(true)

    try {
      const response = await assistantApi.chat(text, history)
      addAssistantMessage(response.reply || t('عذراً، ما فهمت طلبك', 'Sorry, I did not understand your request'))
      setPending(response.pending_action ?? null)
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirm = async () => {
    if (!pending || loading) return
    setLoading(true)
    try {
      const res = await assistantApi.confirm(pending.draft_id)
      addAssistantMessage(res.message)
      setPending(null)
      if (res.status === 'created') {
        notify(t('تم تأكيد الطلب!', 'Order confirmed!'), 'success')
        onClose()
        navigate(res.order?.id ? `/orders/${res.order.id}` : '/orders')
      }
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = async () => {
    if (!pending || loading) return
    setLoading(true)
    try {
      const res = await assistantApi.cancel(pending.draft_id)
      addAssistantMessage(res.message)
      setPending(null)
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="assistant-overlay" onClick={onClose}>
      <div className="assistant-window" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="assistant-header">
          <div className="assistant-title">
            <Robot size={24} weight="duotone" />
            <span>{t('المساعد الذكي', 'Smart Assistant')}</span>
          </div>
          <button onClick={onClose} className="assistant-close" aria-label={t('إغلاق', 'Close')}>
            <X size={20} />
          </button>
        </div>

        {/* Messages */}
        <div className="assistant-messages">
          {messages.map((msg) => (
            <div key={msg.id} className={`assistant-message assistant-message--${msg.role}`}>
              <div className="message-avatar">
                {msg.role === 'user' ? <User size={20} weight="duotone" /> : <Robot size={20} weight="duotone" />}
              </div>
              <div className="message-content">{msg.content}</div>
            </div>
          ))}
          {loading && (
            <div className="assistant-message assistant-message--assistant">
              <div className="message-avatar">
                <Robot size={20} weight="duotone" />
              </div>
              <div className="message-typing">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* ملخص الطلب المقترح + أزرار التأكيد */}
        {pending && (
          <div className="assistant-pending">
            <ul className="assistant-summary">
              {(pending.summary.items ?? []).map((it, i) => (
                <li key={i}>
                  <span>{it.name} × {it.quantity}</span>
                  {it.line_total != null && <span>{formatPrice(it.line_total)}</span>}
                </li>
              ))}
              {pending.summary.total != null && (
                <li className="assistant-summary-total">
                  <span>{t('الإجمالي', 'Total')}</span>
                  <span>{formatPrice(pending.summary.total)}</span>
                </li>
              )}
            </ul>
            <div className="assistant-actions">
              <button onClick={handleConfirm} disabled={loading} className="action-btn action-btn--confirm">
                {t('تأكيد الطلب', 'Confirm Order')}
              </button>
              <button onClick={handleCancel} disabled={loading} className="action-btn action-btn--cancel">
                {t('إلغاء', 'Cancel')}
              </button>
            </div>
          </div>
        )}

        {/* Input */}
        {user ? (
          <div className="assistant-input">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && sendMessage()}
              placeholder={t('اكتب رسالتك...', 'Type your message...')}
              maxLength={800}
              disabled={loading}
            />
            <button onClick={sendMessage} disabled={loading || !input.trim()} aria-label={t('إرسال', 'Send')}>
              <PaperPlaneRight size={20} weight="fill" />
            </button>
          </div>
        ) : (
          <div className="assistant-login">
            {t('سجّل دخولك لتحكي مع المساعد.', 'Sign in to chat with the assistant.')}{' '}
            <Link to="/login" onClick={onClose}>{t('تسجيل الدخول', 'Sign in')}</Link>
          </div>
        )}
      </div>
    </div>
  )
}
