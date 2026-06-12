import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { format, parseISO } from 'date-fns'
import { Cake, CalendarDays, Flame, HandHelping, Megaphone, PartyPopper, Pin, Send, Sparkles, Trash2 } from 'lucide-react'
import { cn, download, relTime } from '@/lib/utils'
import type { Post } from '@/types'
import { ROLE_RANK } from '@/types'
import { act } from '@/store/data'
import { post as apiPost, del, patch } from '@/lib/api'
import { useUI } from '@/store/ui'
import { EmptyArt } from '@/components/graphics'
import { Btn, EmptyState, Segmented, TextArea, TextInput } from '@/components/ui'
import { SectionCard, SectionHead, UserAvatar, firstName, fmtDay, userById, useWs } from '@/components/grow-bits'

const KIND_META = {
  announcement: { label: 'Announcement', icon: Megaphone, cls: 'text-ember bg-ember/10' },
  prayer: { label: 'Prayer', icon: HandHelping, cls: 'text-lake bg-lake/10' },
  praise: { label: 'Praise', icon: Sparkles, cls: 'text-gold bg-gold/10' },
} as const

function Composer() {
  const ws = useWs()
  const canAnnounce = ROLE_RANK[ws.me.role] >= 2
  const [kind, setKind] = useState<Post['kind']>('praise')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [anon, setAnon] = useState(false)

  const submit = async () => {
    const ok = await act(
      () => apiPost('/posts', { kind, title: kind === 'announcement' ? title.trim() || null : null, body: body.trim(), anonymous: anon }),
      { title: 'Posted to the community' },
    )
    if (ok) { setTitle(''); setBody(''); setAnon(false) }
  }

  return (
    <SectionCard>
      <div className="flex flex-wrap items-center gap-1.5">
        {(Object.keys(KIND_META) as Post['kind'][]).map((k) => {
          if (k === 'announcement' && !canAnnounce) return null
          const M = KIND_META[k]
          return (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={cn('inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-bold transition-colors', kind === k ? 'border-transparent ' + M.cls : 'border-line text-dim hover:border-faint')}
            >
              <M.icon size={13} /> {M.label}
            </button>
          )
        })}
      </div>
      {kind === 'announcement' && (
        <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Headline" className="mt-3" />
      )}
      <TextArea
        value={body} onChange={(e) => setBody(e.target.value)} rows={2} className="mt-3"
        placeholder={kind === 'prayer' ? 'Share a prayer request — the Woods family shows up…' : kind === 'praise' ? 'Celebrate something or someone…' : 'What does everyone need to know?'}
      />
      <div className="mt-3 flex items-center justify-between">
        {kind !== 'announcement' ? (
          <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-dim">
            <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} className="h-3.5 w-3.5 accent-[#1E5B45]" />
            Post anonymously
          </label>
        ) : <span />}
        <Btn variant="primary" size="sm" disabled={!body.trim()} onClick={() => void submit()}><Send size={13} /> Post</Btn>
      </div>
    </SectionCard>
  )
}

function PostCard({ post }: { post: Post }) {
  const ws = useWs()
  const me = ws.me
  const [comment, setComment] = useState('')
  const [showComments, setShowComments] = useState(false)
  const author = post.anonymous ? undefined : userById(ws, post.authorId)
  const M = KIND_META[post.kind]
  const reactions = post.kind === 'prayer' ? ['🙏', '❤️'] : ['🎉', '❤️', '🔥', '👏']
  const canDelete = post.mine || me.role === 'admin'
  const canPin = ROLE_RANK[me.role] >= 2

  const react = (emoji: string) => void act(() => apiPost(`/posts/${post.id}/react`, { emoji }))
  const sendComment = async () => {
    if (await act(() => apiPost(`/posts/${post.id}/comments`, { text: comment.trim() }))) setComment('')
  }

  return (
    <SectionCard className={cn(post.pinned && 'border-ember/40')}>
      <div className="flex items-center gap-2.5">
        {post.anonymous
          ? <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sunken text-[15px]" aria-hidden>🤫</span>
          : <UserAvatar user={author} size={32} ring={false} />}
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-ink">{post.anonymous ? 'Someone at the Woods' : author?.name}</p>
          <p className="font-mono text-[10px] text-faint">{relTime(post.createdAt)}</p>
        </div>
        <span className={cn('inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-[10.5px] font-bold', M.cls)}>
          <M.icon size={11} /> {M.label}
        </span>
        {post.kind === 'announcement' && canPin ? (
          <button
            onClick={() => void act(() => patch(`/posts/${post.id}/pin`), { title: post.pinned ? 'Unpinned' : 'Pinned to top' })}
            className={cn('shrink-0 transition-colors', post.pinned ? 'text-ember' : 'text-faint hover:text-ember')}
            aria-label={post.pinned ? 'Unpin' : 'Pin'}
          >
            <Pin size={14} />
          </button>
        ) : post.pinned ? <Pin size={13} className="shrink-0 text-ember" /> : null}
        {canDelete && (
          <button onClick={() => void act(() => del(`/posts/${post.id}`), { title: 'Post removed' })} className="shrink-0 text-faint transition-colors hover:text-danger" aria-label="Delete post">
            <Trash2 size={14} />
          </button>
        )}
      </div>
      {post.title && <h3 className="mt-3 text-[15px] font-bold text-ink">{post.title}</h3>}
      <p className="mt-2 whitespace-pre-wrap text-[13.5px] font-medium leading-relaxed text-ink">{post.body}</p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {reactions.map((emoji) => {
          const who = post.reactions[emoji] ?? []
          const mine = who.includes(me.id)
          return (
            <button
              key={emoji}
              onClick={() => react(emoji)}
              className={cn('inline-flex h-7 items-center gap-1 rounded-full border px-2 text-[13px] transition-all active:scale-90', mine ? 'border-pine/50 bg-pine/10' : who.length ? 'border-line bg-sunken' : 'border-transparent opacity-50 hover:border-line hover:opacity-100')}
            >
              {emoji}{who.length > 0 && <span className="font-mono text-[10.5px] font-bold text-dim">{who.length}</span>}
            </button>
          )
        })}
        <button onClick={() => setShowComments(!showComments)} className="ml-auto text-[11.5px] font-bold text-dim hover:text-ink">
          {post.comments.length ? `${post.comments.length} comment${post.comments.length === 1 ? '' : 's'}` : 'Comment'}
        </button>
      </div>

      {(showComments || post.comments.length > 0) && (
        <div className="mt-3 space-y-2 border-t border-line pt-3">
          {post.comments.map((c) => {
            const by = userById(ws, c.authorId)
            return (
              <div key={c.id} className="flex gap-2">
                <UserAvatar user={by} size={22} ring={false} className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1 rounded-xl bg-sunken/70 px-3 py-2">
                  <span className="text-[11.5px] font-bold text-ink">{firstName(by?.name)}</span>
                  <span className="ml-2 font-mono text-[9.5px] text-faint">{relTime(c.at)}</span>
                  <p className="mt-0.5 text-[12.5px] font-medium leading-snug text-dim">{c.text}</p>
                </div>
              </div>
            )
          })}
          <div className="flex gap-2">
            <TextInput value={comment} onChange={(e) => setComment(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && comment.trim() && void sendComment()} placeholder="Add a comment…" className="h-9" />
            <Btn size="sm" variant="soft" disabled={!comment.trim()} onClick={() => void sendComment()}><Send size={13} /></Btn>
          </div>
        </div>
      )}
    </SectionCard>
  )
}

export function Community() {
  const ws = useWs()
  const [tab, setTab] = useState<'feed' | 'events' | 'celebrations'>('feed')

  const celebrations = useMemo(() => {
    const thisMonth = format(new Date(), 'MM')
    const birthdays = ws.users
      .filter((u) => u.active && u.birthday?.startsWith(thisMonth))
      .sort((a, b) => (a.birthday ?? '').localeCompare(b.birthday ?? ''))
    const year = new Date().getFullYear()
    const anniversaries = ws.users
      .filter((u) => u.active && u.startDate && u.startDate.slice(5, 7) === thisMonth)
      .map((u) => ({ u, years: year - Number(u.startDate!.slice(0, 4)) }))
      .filter((x) => x.years > 0)
      .sort((a, b) => b.years - a.years)
    return { birthdays, anniversaries }
  }, [ws.users])

  const addIcs = (e: typeof ws.events[number]) => {
    const dt = (d: Date) => d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
    const start = parseISO(e.date)
    const end = new Date(start.getTime() + 2 * 3600_000)
    download(`${e.title.slice(0, 40)}.ics`, ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Portage//EN', 'BEGIN:VEVENT',
      `UID:${e.id}@portage`, `DTSTAMP:${dt(new Date())}`, `DTSTART:${dt(start)}`, `DTEND:${dt(end)}`,
      `SUMMARY:${e.title.replace(/[,;]/g, ' ')}`, `LOCATION:${(e.location ?? '').replace(/[,;]/g, ' ')}`,
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), 'text/calendar')
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4">
        <Segmented
          options={[
            { value: 'feed' as const, label: <span className="inline-flex items-center gap-1.5"><Flame size={13} /> Feed</span> },
            { value: 'events' as const, label: <span className="inline-flex items-center gap-1.5"><CalendarDays size={13} /> Events</span> },
            { value: 'celebrations' as const, label: <span className="inline-flex items-center gap-1.5"><PartyPopper size={13} /> Celebrations</span> },
          ]}
          value={tab} onChange={setTab} className="w-full"
        />
      </div>

      {tab === 'feed' && (
        <div className="space-y-3">
          <Composer />
          {ws.posts.map((p, i) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.04, 0.25) }}>
              <PostCard post={p} />
            </motion.div>
          ))}
        </div>
      )}

      {tab === 'events' && (
        <div className="space-y-3">
          {!ws.events.length && <EmptyState art={<EmptyArt variant="campfire" className="w-full" />} title="No events scheduled" desc="Directors can add staff events here." />}
          {ws.events.map((e) => {
            const d = parseISO(e.date)
            return (
              <SectionCard key={e.id}>
                <div className="flex items-center gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-pine/[0.08]">
                    <span className="font-mono text-[10px] font-bold uppercase text-pine">{format(d, 'MMM')}</span>
                    <span className="font-display text-[20px] font-semibold leading-none text-ink">{format(d, 'd')}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[14.5px] font-bold text-ink">{e.emoji} {e.title}</h3>
                    <p className="text-[11.5px] font-medium text-dim">{fmtDay(e.date)}{e.location && <> · {e.location}</>}</p>
                    {e.descr && <p className="mt-1 text-[12px] font-medium leading-relaxed text-faint">{e.descr}</p>}
                  </div>
                  <Btn size="sm" variant="outline" onClick={() => addIcs(e)} className="shrink-0">+ Calendar</Btn>
                </div>
              </SectionCard>
            )
          })}
        </div>
      )}

      {tab === 'celebrations' && (
        <div className="space-y-4">
          <SectionCard>
            <SectionHead title={<span className="flex items-center gap-2"><Cake size={16} className="text-gold" /> Birthdays this month</span>} />
            {!celebrations.birthdays.length && <p className="text-[12.5px] font-medium text-faint">No birthdays this month — the cake survives.</p>}
            <div className="space-y-1.5">
              {celebrations.birthdays.map((u) => (
                <div key={u.id} className="flex items-center gap-2.5 rounded-lg px-1.5 py-1">
                  <UserAvatar user={u} size={28} ring={false} />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{u.name}</span>
                  <span className="font-mono text-[11px] font-bold text-gold">{format(new Date(2000, Number(u.birthday!.slice(0, 2)) - 1, Number(u.birthday!.slice(3, 5))), 'MMM d')}</span>
                </div>
              ))}
            </div>
          </SectionCard>
          <SectionCard>
            <SectionHead title={<span className="flex items-center gap-2"><PartyPopper size={16} className="text-ember" /> Work anniversaries</span>} />
            {!celebrations.anniversaries.length && <p className="text-[12.5px] font-medium text-faint">No anniversaries this month.</p>}
            <div className="space-y-1.5">
              {celebrations.anniversaries.map(({ u, years }) => (
                <div key={u.id} className="flex items-center gap-2.5 rounded-lg px-1.5 py-1">
                  <UserAvatar user={u} size={28} ring={false} />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{u.name}</span>
                  <span className="font-mono text-[11px] font-bold text-ember">{years} {years === 1 ? 'year' : 'years'} at the Woods 🎉</span>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  )
}
