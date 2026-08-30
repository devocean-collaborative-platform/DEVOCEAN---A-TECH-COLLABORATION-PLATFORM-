import re

with open('src/components/active-team/TeamChat.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add two new state vars after threadIsSending (only if not already there)
if 'threadBodyExpanded' not in content:
    old = '  const [threadIsSending, setThreadIsSending] = useState(false)'
    new = (
        '  const [threadIsSending, setThreadIsSending] = useState(false)\n'
        '  const [threadBodyExpanded, setThreadBodyExpanded] = useState(false)\n'
        '  const [decisionExpanded, setDecisionExpanded] = useState(false)'
    )
    content = content.replace(old, new, 1)
    print('State vars added')
else:
    print('State vars already present')

# 2. Make thread body collapsible (2 lines on mobile)
old_body = (
    '                          <p className="font-mona text-[13px] md:text-[14px] text-white/55 leading-7 whitespace-pre-wrap break-words">'
    '{thread.body}</p>'
)
new_body = (
    '                          <div>\n'
    '                            <p className={`font-mona text-[13px] md:text-[14px] text-white/55 leading-7 whitespace-pre-wrap break-words ${threadBodyExpanded ? \'\' : \'line-clamp-2 md:line-clamp-none\'}`}>'
    '{thread.body}</p>\n'
    '                            <button onClick={() => setThreadBodyExpanded(v => !v)} className="mt-1 text-[10px] font-jetbrains text-cyan-400/70 hover:text-cyan-300 transition-colors md:hidden">'
    '{threadBodyExpanded ? \'▲ Less\' : \'▼ More\'}</button>\n'
    '                          </div>'
)
if old_body in content:
    content = content.replace(old_body, new_body, 1)
    print('Body collapsible added')
else:
    print('WARNING: old_body not found - checking variant...')
    # Try with escaped angle brackets (TSX uses < > not &lt; &gt;)
    print(repr(content[content.find('thread.body'):content.find('thread.body')+200]))

# 3. Replace accepted decision section with collapsible + remove button
old_decision = (
    '                        {thread.decision_reply_id && (() => {\n'
    '                          const decision = replies.find(reply => reply.id === thread.decision_reply_id)\n'
    '                          return decision ? <div className="mt-5 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] p-3"><div className="mb-1 flex items-center gap-1.5 text-[9px] font-jetbrains uppercase tracking-widest text-amber-200"><Sparkles className="h-3 w-3" /> Accepted decision</div><p className="font-mona text-[12px] leading-relaxed text-white/80 whitespace-pre-wrap break-words">{decision.content}</p></div> : null\n'
    '                        })()}'
)
new_decision = (
    '                        {thread.decision_reply_id && (() => {\n'
    '                          const decision = replies.find(reply => reply.id === thread.decision_reply_id)\n'
    '                          const isAuthorized = members.some(m => m.user_id === currentUserId && (m.role === \'owner\' || m.role === \'admin\'))\n'
    '                          return decision ? (\n'
    '                            <div className="mt-5 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] p-3">\n'
    '                              <div className="mb-2 flex items-center justify-between gap-2">\n'
    '                                <div className="flex items-center gap-1.5 text-[9px] font-jetbrains uppercase tracking-widest text-amber-200"><Sparkles className="h-3 w-3" /> Accepted decision</div>\n'
    '                                {isAuthorized && <button onClick={() => updateThreadWorkflow(thread.id, { decision_reply_id: null })} className="text-[9px] font-jetbrains text-red-400/70 hover:text-red-300 transition-colors shrink-0">\u2715 Remove decision</button>}\n'
    '                              </div>\n'
    '                              <p className={`font-mona text-[12px] leading-relaxed text-white/80 whitespace-pre-wrap break-words ${decisionExpanded ? \'\' : \'line-clamp-2\'}`}>{decision.content}</p>\n'
    '                              <button onClick={() => setDecisionExpanded(v => !v)} className="mt-1 text-[10px] font-jetbrains text-amber-400/70 hover:text-amber-300 transition-colors">{decisionExpanded ? \'▲ Less\' : \'▼ More\'}</button>\n'
    '                            </div>\n'
    '                          ) : null\n'
    '                        })()}'
)
if old_decision in content:
    content = content.replace(old_decision, new_decision, 1)
    print('Decision section updated')
else:
    print('WARNING: old_decision not found')

with open('src/components/active-team/TeamChat.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Done writing file.')
