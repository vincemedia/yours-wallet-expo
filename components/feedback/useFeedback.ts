import { useCallback, useState, useEffect, useSyncExternalStore, useRef } from 'react'
import { AppState, Keyboard, Platform } from 'react-native'
import { copyFeedbackImage, pickFeedbackImage } from '@/modules/secure-surface'
import { createInvitation, issueDraft, quietMs, recentMs, type Reaction, type Source, type Target } from './feedback'

// Android may background the app before the sheet receives keyboardDidHide.
// Let it release its keyboard padding before handing off to another activity.
async function dismissForPicker() {
  if (Platform.OS !== 'android' || !Keyboard.isVisible()) {
    Keyboard.dismiss()
    return
  }
  await new Promise<void>(resolve => {
    const finish = () => {
      clearTimeout(timer)
      listener.remove()
      resolve()
    }
    const timer = setTimeout(finish, 600)
    const listener = Keyboard.addListener('keyboardDidHide', finish)
    Keyboard.dismiss()
  })
}

type State = {
  source: Source
  step: 'ask' | 'write' | 'opened'
  reaction: Reaction | null
  text: string
  image?: string
  copied?: boolean
}
export function useFeedback(
  invitation: ReturnType<typeof createInvitation>,
  target: Target,
  version: string,
  platform: string,
  quiet: boolean,
  launch: (url: string) => Promise<void>
) {
  const pending = useSyncExternalStore(invitation.subscribe, invitation.snapshot)
  const [form, setForm] = useState<State | null>(null)
  const [failed, setFailed] = useState<'failed' | 'pickFailed' | 'copyFailed' | null>(null)
  const [picking, setPicking] = useState(false)
  const session = useRef(0)
  const [opening, setOpening] = useState(false)
  const busy = useRef(false)
  const active = useRef(true)
  const idle = useRef(quiet)
  idle.current = quiet

  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  useEffect(() => {
    if (!pending) return
    const remaining = Math.max(0, pending.at + recentMs - Date.now())
    const timer = setTimeout(() => invitation.expire(pending), remaining)
    return () => clearTimeout(timer)
  }, [invitation, pending])
  useEffect(() => {
    if (!pending || form || !quiet) return
    const timer = setTimeout(async () => {
      if (!idle.current || !(await invitation.claim(pending)) || !active.current || !idle.current) return
      setForm(current => current ?? { source: pending.task, reaction: null, text: '', step: 'ask' })
    }, quietMs)
    return () => clearTimeout(timer)
  }, [invitation, pending, quiet, form])
  useEffect(() => {
    if (!quiet)
      setForm(current =>
        current?.step === 'ask' && !current.reaction && current.source !== 'screenshot' ? null : current
      )
  }, [quiet])
  const open = useCallback(
    (source: 'settings' | 'screenshot') => {
      if (source === 'settings') void invitation.retire()
      setFailed(null)
      setForm(current =>
        current && current.step !== 'ask'
          ? current
          : {
              source,
              step: source === 'settings' ? 'write' : 'ask',
              text: '',
              reaction: null
            }
      )
    },
    [invitation]
  )
  const close = useCallback(() => {
    session.current++
    setPicking(false)
    void invitation.retire()
    setForm(null)
    setFailed(null)
  }, [invitation])
  const write = (reaction: Reaction | null) => {
    void invitation.retire()
    setForm(current => current && { ...current, reaction, step: 'write' })
  }
  const toggleImage = async () => {
    if (form?.step !== 'write' || picking || busy.current) return
    setFailed(null)
    if (form.image) {
      setForm(current => current && { ...current, image: undefined })
      return
    }
    const id = session.current
    setPicking(true)
    try {
      await dismissForPicker()
      if (!active.current || id !== session.current || AppState.currentState !== 'active') return
      const image = await pickFeedbackImage()
      if (image && active.current && id === session.current) {
        setForm(current => (current?.step === 'write' ? { ...current, image } : current))
      }
    } catch {
      if (active.current && id === session.current) setFailed('pickFailed')
    } finally {
      if (active.current && id === session.current) setPicking(false)
    }
  }
  const draft = form && issueDraft(target, form.source, form.reaction, form.text, version, platform)
  const submit = async () => {
    if (!draft?.url || form?.step !== 'write' || picking || busy.current) return
    const id = session.current
    busy.current = true
    setOpening(true)
    setFailed(null)
    try {
      if (form.image) {
        const copied = await copyFeedbackImage(form.image).catch(() => false)
        if (!active.current || id !== session.current) return
        if (!copied) {
          setFailed('copyFailed')
          return
        }
      }
      await launch(draft.url)
      if (active.current)
        setForm(current =>
          current === form ? { ...current, image: undefined, copied: !!form.image, step: 'opened' } : current
        )
    } catch {
      if (active.current && id === session.current) setFailed('failed')
    } finally {
      busy.current = false
      if (active.current) setOpening(false)
    }
  }
  return {
    form,
    open,
    close,
    write,
    draft,
    submit,
    toggleImage,
    picking,
    failed,
    opening,
    edit(text: string) {
      setFailed(null)
      setForm(current => current && { ...current, text })
    },
    back() {
      session.current++
      setPicking(false)
      setFailed(null)
      setForm(
        current =>
          current && { ...current, image: undefined, copied: false, step: current.step === 'opened' ? 'write' : 'ask' }
      )
    }
  }
}
