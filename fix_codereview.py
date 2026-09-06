import re

with open('src/components/workspace/CodeReviewRequestCard.tsx', 'r', encoding='utf-8') as f:
    code = f.read()

code_section = '''              <div className="shrink-0 p-4 border-b border-white/[0.06] bg-[#0A0A0A] overflow-hidden">
                <div className="text-[10px] sm:text-xs font-mono text-[#a89f91] bg-[#1e1e1e] p-3 rounded-lg overflow-x-auto custom-scrollbar">
                  {description?.split('\\n').map((line: string, i: number) => (
                    <div key={i} className="flex gap-4">
                      <span className="text-white/20 select-none w-4 text-right shrink-0">{i + 1}</span>
                      <span className="whitespace-pre">{line}</span>
                    </div>
                  ))}
                </div>
              </div>'''

header_end = '''              </div>
              
              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 custom-scrollbar min-h-0">'''

code = code.replace(header_end, header_end.replace('              <div className="flex-1 overflow-y-auto', code_section + '\n              <div className="flex-1 overflow-y-auto'))

new_comment_style = '''                        <div className="relative px-1 py-1 pr-8">
                          <p className="text-xs font-mona text-white/65 leading-relaxed whitespace-pre-wrap break-words">
                            {comment.details?.text}
                          </p>
                          {(isOwner || isAdmin) && (
                            <button 
                              onClick={() => handleDeleteComment(comment.activity_id)}
                              className="absolute right-0 top-0 p-1 rounded-lg text-red-400/50 hover:text-red-400 transition-all"
                              title="Delete comment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    {/* Curved line separator */}
                    <div className="w-8 h-4 border-l border-b border-white/10 rounded-bl-xl ml-3 mb-2 shrink-0" />'''

pattern = re.compile(r'<div className="relative bg-white/\[0\.04\] border border-white/\[0\.06\].*?</button>\s*\)}\s*</div>\s*</div>\s*</div>', re.DOTALL)
code = pattern.sub(new_comment_style, code)

with open('src/components/workspace/CodeReviewRequestCard.tsx', 'w', encoding='utf-8') as f:
    f.write(code)
