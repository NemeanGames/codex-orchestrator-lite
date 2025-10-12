import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { motion } from 'framer-motion'

/***********************************************************
 * CODEX ORCHESTRATOR — MV3 CONDENSED APP (FULL WIREFRAME)
 * Single-file scaffold for Chrome extension popup/side-panel
 * - Tabs merged: Home( Dashboard+Monitor ), Repos( +Wizard ),
 *   Editor( +Timeline ), Collab, Settings( +Channels + Self‑test )
 * - Inline SVG icons, no external assets
 * - Repo cover manager: drag-drop, clipboard paste, localStorage
 * - Heartbeat & job loop: pause/resume/retry + stalled detection
 * - Deterministic gradient banners for missing images
 * - Compact shadcn/ui usage; Tailwind classes only
 ***********************************************************/

export default function CodexOrchestratorApp() {
  const TABS = ['Home','Repos','Editor','Collab','Settings'] as const
  const [tab, setTab] = useState<typeof TABS[number]>('Home')
  const [query, setQuery] = useState('')

  // System metrics heartbeat (simulated)
  const [metrics, setMetrics] = useState({ cpu: 24, mem: 1320, ping: '—' })
  useEffect(() => {
    const t = setInterval(() => {
      setMetrics(m => ({
        cpu: clamp(1, 100, m.cpu + (Math.random() * 8 - 4)),
        mem: Math.max(256, m.mem + (Math.random() * 120 - 60)),
        ping: new Date().toLocaleTimeString()
      }))
    }, 30000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="min-h-screen bg-[#0a0e10] text-gray-200 flex flex-col w-[420px]">
      {/* Header */}
      <header className="flex items-center justify-between p-3 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <Icon name="logo" className="w-5 h-5"/>
          <h1 className="text-sm font-semibold tracking-wide">Codex Orchestrator</h1>
        </div>
        <div className="text-[10px] text-right leading-tight text-gray-400">
          CPU {Math.round(metrics.cpu)}%<br/>MEM {Math.round(metrics.mem)}MB
        </div>
      </header>

      {/* Tabs */}
      <nav className="flex border-b border-gray-800 text-xs font-medium">
        {TABS.map(t => (
          <Button key={t} variant={tab===t? 'default':'ghost'} onClick={()=>setTab(t)} className={`flex-1 rounded-none ${tab===t? 'bg-[#1b2228]':'text-gray-400 hover:text-white'}`}>{t}</Button>
        ))}
      </nav>

      {/* Global search + context action */}
      <div className="p-2 bg-[#0d1316] border-b border-gray-800 flex items-center gap-2">
        <Input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search repos, jobs, commits…" className="bg-[#12181b] text-xs"/>
        <Button size="sm" className="bg-green-600 hover:bg-green-700">Run</Button>
      </div>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto p-3 space-y-3">
        {tab==='Home' && <HomePanel/>}
        {tab==='Repos' && <ReposPanel globalQuery={query}/>} 
        {tab==='Editor' && <EditorPanel/>}
        {tab==='Collab' && <CollabPanel/>}
        {tab==='Settings' && <SettingsPanel metrics={metrics}/>} 
      </main>

      {/* Footer */}
      <footer className="p-2 text-center text-[10px] text-gray-500 border-t border-gray-800">Last ping {metrics.ping}</footer>

      <QuickDrawer/>
      <ActionFAB/>
    </div>
  )
}

/******************** Icons (inline, MV3‑safe) ********************/
function Icon({ name, className = 'w-4 h-4 text-gray-400' }: { name: string; className?: string }){
  switch(name){
    case 'logo': return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <circle cx="12" cy="12" r="10" fill="#1b2228" />
        <path d="M7 12h10M12 7v10" stroke="#34d399" strokeWidth="2"/>
      </svg>
    )
    case 'image': return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="9" cy="9" r="2" />
        <polyline points="21,18 15,12 9,18 6,15 3,18" />
      </svg>
    )
    case 'dots': return (
      <svg viewBox="0 0 24 24" className={className}><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>
    )
    default: return null
  }
}

/******************** Utilities ********************/
const nowIso = () => new Date().toISOString()
const secs = (ms:number) => Math.max(0, Math.round(ms/1000))
const clamp = (lo:number, hi:number, v:number) => Math.min(hi, Math.max(lo, v))

function hashHue(s:string){ let h=0; for(let i=0;i<s.length;i++) h=(h*31 + s.charCodeAt(i))>>>0; return h%360 }
function bannerStyle(seed:string){ const h=hashHue(seed); return { background: `linear-gradient(135deg, hsl(${h} 60% 18%), hsl(${(h+36)%360} 60% 12%))` } as React.CSSProperties }

function diffLines(a = '', b = ''){
  const aL = a.split('\n'); const bL = b.split('\n'); const max = Math.max(aL.length, bL.length)
  const out: Array<{type:'eq'|'add'|'del'|'chg'; left:string; right:string; i:number}> = []
  for(let i=0;i<max;i++){
    const left=aL[i]??''; const right=bL[i]??''
    if(left===right) out.push({type:'eq',left,right,i})
    else if(right && !left) out.push({type:'add',left:'',right,i})
    else if(left && !right) out.push({type:'del',left,right:'',i})
    else out.push({type:'chg',left,right,i})
  }
  return out
}

/******************** Home: Dashboard + Monitor ********************/
function HomePanel(){
  type Job = { id:string; name:string; repo:string; phase:'Queue'|'Planning'|'Running'|'Merging'|'Done'|'Error'|'Paused'|'Stalled'; progress:number; cpu:number; mem:number; queuedAt:string; startedAt?:string; lastUpdate:string }
  const [jobs, setJobs] = useState<Job[]>([
    { id:'j1', name:'Docs deploy', repo:'analytics-map-pages', phase:'Running', progress:42, cpu:37, mem:512, queuedAt: nowIso(), startedAt: nowIso(), lastUpdate: nowIso() },
    { id:'j2', name:'Merge branches', repo:'zombie-extraction-world', phase:'Planning', progress:10, cpu:5, mem:220, queuedAt: nowIso(), startedAt: nowIso(), lastUpdate: nowIso() }
  ])
  const [activity, setActivity] = useState<Array<{id:string; msg:string; at:string}>>([
    { id:'a1', msg:'Codex-Bot queued "merge branches" on veggie-match', at:'07:05' },
    { id:'a2', msg:'Adrian approved PR #77 analytics-map-pages', at:'06:58' }
  ])

  // Pulse + stall detection
  useEffect(()=>{
    const tick = setInterval(()=>{
      setJobs(prev => prev.map(j => {
        const age = Date.now() - new Date(j.lastUpdate).getTime()
        if(['Running','Planning'].includes(j.phase)){
          const p = Math.min(100, j.progress + Math.random()*12)
          const phase = p>=100? 'Merging' : j.phase
          return { ...j, progress:p, cpu:clamp(3,100,j.cpu+(Math.random()*10-5)), mem:Math.max(128,j.mem+(Math.random()*40-20)), lastUpdate: nowIso(), phase }
        }
        if(j.phase==='Merging'){
          const done = Math.random()>0.6
          return { ...j, phase: done? 'Done':'Merging', progress: done? 100:j.progress, lastUpdate: nowIso() }
        }
        if(['Running','Planning','Merging'].includes(j.phase) && age>120000){ // 2 min
          const id = `alert-${Date.now()}`
          setActivity(a => [{ id, msg:`⚠️ ${j.name} in ${j.repo} appears stalled (${secs(age)}s)`, at:new Date().toLocaleTimeString() }, ...a])
          return { ...j, phase:'Stalled' }
        }
        return j
      }))
    }, 60000)
    return ()=>clearInterval(tick)
  }, [])

  const pauseJob = (id:string) => setJobs(prev => prev.map(j => j.id===id ? { ...j, phase:'Paused' } : j))
  const resumeJob = (id:string) => setJobs(prev => prev.map(j => j.id===id && j.phase==='Paused' ? { ...j, phase:'Running', lastUpdate: nowIso() } : j))
  const retryJob = (id:string) => setJobs(prev => prev.map(j => j.id===id && j.phase==='Stalled' ? { ...j, phase:'Running', lastUpdate: nowIso() } : j))

  return (
    <>
      <h2 className="text-sm font-semibold mb-2">Active Jobs</h2>
      <div className="grid gap-2">
        {jobs.map(j => (
          <Card key={j.id} className="bg-[#12181b] border-gray-800">
            <CardContent className="p-3 text-xs">
              <div className="flex justify-between items-center">
                <div>
                  <div className="font-medium text-gray-200">{j.name}</div>
                  <div className="text-gray-500">{j.repo} • last {secs(Date.now()-new Date(j.lastUpdate).getTime())}s ago</div>
                </div>
                <div className={`text-[10px] px-2 py-0.5 rounded border border-gray-700 ${j.phase==='Stalled'? 'text-red-400':'text-gray-400'}`}>{j.phase}</div>
              </div>
              <div className="h-1.5 bg-slate-800 rounded mt-2 overflow-hidden">
                <div style={{ width: `${j.progress}%` }} className={`h-full ${j.phase==='Stalled'? 'bg-red-500':'bg-emerald-500'}`} />
              </div>
              <div className="flex gap-4 mt-2 text-[11px] text-gray-400">
                <div>CPU {Math.round(j.cpu)}%</div>
                <div>MEM {Math.round(j.mem)}MB</div>
              </div>
                <div className="flex gap-2 mt-2">
                {j.phase!=='Paused' && <Button size="sm" variant="outline" className="border-gray-700" onClick={()=>pauseJob(j.id)}>Pause</Button>}
                {j.phase==='Paused' && <Button size="sm" className="bg-[#22292c] border border-gray-700" onClick={()=>resumeJob(j.id)}>Resume</Button>}
                {j.phase==='Stalled' && <Button size="sm" className="bg-red-600" onClick={()=>retryJob(j.id)}>Retry</Button>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <h2 className="text-sm font-semibold mt-4 mb-2">Recent Activity</h2>
      <div className="bg-[#0f1417] border border-gray-800 rounded p-2 text-[11px] max-h-40 overflow-auto">
        {activity.map(a => (
          <div key={a.id} className="text-gray-300 border-b border-gray-800 py-1">
            <span className="text-gray-500 mr-2">[{a.at}]</span>{a.msg}
          </div>
        ))}
      </div>
    </>
  )
}

/******************** Repos: Explorer + Inline Wizard ********************/
function ReposPanel({ globalQuery }:{ globalQuery:string }){
  const { repos, setImage } = useRepoImages([
    { id:'r1', name:'3ds-browser', owner:'NemeanGames', lang:'JS', stars:27, updated:'2025-10-05', summary:'3DS-compatible web app and tools' },
    { id:'r2', name:'veggie-match', owner:'NemeanGames', lang:'TS', stars:13, updated:'2025-10-06', summary:'Veggie alternatives discovery UI' },
    { id:'r3', name:'zombie-extraction-world', owner:'NemeanGames', lang:'C#', stars:41, updated:'2025-10-07', summary:'Extraction survival world systems' },
    { id:'r4', name:'analytics-map-pages', owner:'NemeanGames', lang:'JS', stars:9, updated:'2025-10-07', summary:'Analytics map site with tiles' }
  ])
  const [language, setLanguage] = useState<'All'|'JS'|'TS'|'C#'>('All')
  const [query, setQuery] = useState(globalQuery)
  const [showNew, setShowNew] = useState(false)

  useEffect(()=>{ setQuery(globalQuery) }, [globalQuery])

  const filtered = useMemo(()=>{
    return repos.filter(r => (language==='All'||r.lang===language) && (`${r.owner}/${r.name}`.toLowerCase().includes(query.toLowerCase())))
  }, [repos, language, query])

  return (
    <section>
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-semibold">Repository Explorer</h2>
        <Button size="sm" onClick={()=>setShowNew(v=>!v)}>{showNew? 'Close':'New'}</Button>
      </div>
      {showNew && <InlineRepoWizard/>}
      <div className="flex gap-2 mb-2">
        <div className="flex items-center bg-[#1a2124] rounded px-2 py-1 flex-1">
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-gray-400 mr-1"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="17" y2="17"/></svg>
          <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search owner/repo" className="bg-transparent w-full focus:outline-none text-xs text-gray-300"/>
        </div>
        <select value={language} onChange={e=>setLanguage(e.target.value as any)} className="bg-[#1a2124] border border-gray-700 rounded px-2 text-xs">
          <option>All</option><option>JS</option><option>TS</option><option>C#</option>
        </select>
      </div>
      <div className="grid gap-3">
        {filtered.map(r => (
          <motion.div key={r.id} whileHover={{ scale: 1.02 }}>
            <Card className="bg-[#151b1d]/80 border-gray-800 overflow-hidden">
              <div className="w-full h-28" style={r.image? undefined : bannerStyle(r.name)}>
                {r.image && <img src={r.image} className="w-full h-28 object-cover"/>}
              </div>
              <CardContent className="p-3">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-medium text-gray-100">{r.owner}/{r.name}</h3>
                  <span className="text-[10px] text-gray-500">{r.lang}</span>
                </div>
                <div className="text-xs text-gray-400 mt-0.5">⭐ {r.stars} • Updated {r.updated}</div>
                <div className="flex gap-2 mt-2">
                  <Button size="sm" className="bg-[#22292c] border border-gray-700">Open</Button>
                  <Button size="sm" variant="outline" className="border-gray-700">Branches</Button>
                  <Button size="sm" variant="outline" className="border-gray-700">PRs</Button>
                </div>
                <RepoCoverManager repo={r} onSetImage={setImage}/>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  )
}

// Repo images state
function useRepoImages(initial:any[]){
  const [repos, setRepos] = useState(initial)
  useEffect(()=>{
    setRepos(prev => prev.map(r => { const saved = localStorage.getItem(`repoImage-${r.id}`); return saved? { ...r, image:saved }: r }))
  },[])
  const setImage = (id:string, url:string|null) => {
    setRepos(prev => prev.map(r => r.id===id? { ...r, image:url }: r))
    const k = `repoImage-${id}`
    if(url) localStorage.setItem(k, url); else localStorage.removeItem(k)
  }
  return { repos, setImage }
}

function RepoCoverManager({ repo, onSetImage }:{ repo:any; onSetImage:(id:string,url:string|null)=>void }){
  const [urlDraft, setUrlDraft] = useState(repo.image??'')
  const pasteFromClipboard = async()=>{
    try{ const text = await navigator.clipboard.readText(); if(validImageUrl(text)){ setUrlDraft(text); onSetImage(repo.id, text) } }catch{}
  }
  const onDrop = (e:React.DragEvent)=>{ e.preventDefault(); const f=e.dataTransfer.files?.[0]; if(f&&f.type.startsWith('image/')){ const blobUrl=URL.createObjectURL(f); setUrlDraft(blobUrl); onSetImage(repo.id, blobUrl) } }
  return (
    <div className="mt-2 bg-[#12181b] border border-gray-800 rounded p-2" onDrop={onDrop} onDragOver={e=>e.preventDefault()}>
      {repo.image? <img src={repo.image} className="h-24 w-full object-cover mb-2"/> : <div className="text-gray-500 flex items-center justify-center h-24"><Icon name="image" className="h-5 w-5 mr-2"/>Drop image or paste URL</div>}
      <div className="flex gap-2">
        <Input value={urlDraft} onChange={e=>setUrlDraft(e.target.value)} placeholder="Paste image URL (https/blob/data)" className="flex-1 text-xs" />
        <Button size="sm" onClick={()=>validImageUrl(urlDraft)&&onSetImage(repo.id,urlDraft)}>Save</Button>
      </div>
      <div className="flex gap-2 mt-2">
        <Button size="sm" variant="outline" className="border-gray-700" onClick={pasteFromClipboard}>Paste</Button>
        <Button size="sm" variant="outline" className="border-gray-700" onClick={()=>onSetImage(repo.id,null)}>Remove</Button>
      </div>
    </div>
  )
}

function validImageUrl(u?:string|null){ if(!u) return false; try{ const p=new URL(u); return /^(http:|https:|blob:|data:)/.test(p.protocol) }catch{return false} }

function InlineRepoWizard(){
  const [step, setStep] = useState(1)
  const [form, setForm] = useState({ owner:'NemeanGames', name:'', license:'MIT', private:false })
  return (
    <div className="bg-[#0f1417] border border-gray-800 rounded p-3 text-xs mb-2">
      <div className="text-gray-400 mb-2">Step {step} of 3</div>
      {step===1 && (
        <div className="grid grid-cols-1 gap-2">
          <Input value={form.owner} onChange={e=>setForm(f=>({...f, owner:e.target.value}))} placeholder="Owner" className="text-xs"/>
          <Input value={form.name} onChange={e=>setForm(f=>({...f, name:e.target.value}))} placeholder="Repository name" className="text-xs"/>
          <div className="flex gap-2">
            <select value={form.license} onChange={e=>setForm(f=>({...f, license:e.target.value}))} className="bg-[#1a2124] border border-gray-700 rounded px-2 py-1 w-full">
              <option>MIT</option><option>Apache-2.0</option><option>GPL-3.0</option>
            </select>
            <label className="flex items-center gap-2 text-gray-300 text-[11px]"><input type="checkbox" checked={form.private} onChange={e=>setForm(f=>({...f, private:e.target.checked}))}/> Private</label>
          </div>
        </div>
      )}
      {step===2 && (
        <div className="grid grid-cols-1 gap-2">
          <textarea placeholder="README.md" className="bg-[#1a2124] border border-gray-700 rounded px-2 py-1 min-h-[100px]"></textarea>
          <textarea placeholder=".gitignore" className="bg-[#1a2124] border border-gray-700 rounded px-2 py-1 min-h-[100px]"></textarea>
        </div>
      )}
      {step===3 && (<div className="text-gray-300">Review and confirm to create <span className="font-medium">{form.owner}/{form.name}</span>.</div>)}
      <div className="flex justify-between mt-3">
        <Button size="sm" variant="outline" className="border-gray-700" onClick={()=>setStep(s=>Math.max(1,s-1))}>Back</Button>
        <div className="flex gap-2">
          <Button size="sm" className="bg-[#22292c] border border-gray-700" onClick={()=>setStep(s=>Math.min(3,s+1))}>Next</Button>
          <Button size="sm" disabled={step!==3} className="bg-green-600">Create</Button>
        </div>
      </div>
    </div>
  )
}

/******************** Editor: Diff + Timeline stub ********************/
function EditorPanel(){
  const [fileA, setA] = useState(`export function hello(){\n  return "hello";\n}`)
  const [fileB, setB] = useState(`export function hello(name){\n  return "hello " + name;\n}`)
  const changes = useMemo(()=>diffLines(fileA,fileB),[fileA,fileB])
  const commits = [
    { id:'c6', repo:'zombie-extraction-world', branch:'main', title:'feat: agent dashboard', by:'codex-bot', at:'2025-10-07 07:03', pr:42 },
    { id:'c4', repo:'3ds-browser', branch:'main', title:'chore: pointer offset fix', by:'codex-bot', at:'2025-10-05 22:11', pr:19 }
  ]
  return (
    <section>
      <h2 className="text-sm font-semibold mb-2">Editor & Diff</h2>
      <div className="grid grid-cols-1 gap-2">
        <div className="grid grid-cols-2 gap-2">
          <textarea value={fileA} onChange={e=>setA(e.target.value)} className="w-full min-h-[180px] bg-[#0f1417] border border-gray-800 rounded p-2 font-mono text-xs"/>
          <textarea value={fileB} onChange={e=>setB(e.target.value)} className="w-full min-h-[180px] bg-[#0f1417] border border-gray-800 rounded p-2 font-mono text-xs"/>
        </div>
        <div>
          <div className="text-xs text-gray-400 mb-1">Preview Diff</div>
          <div className="bg-[#0f1417] border border-gray-800 rounded p-2 font-mono text-[11px] max-h-40 overflow-auto">
            {changes.map(row => (
              <div key={row.i} className={row.type==='eq'? 'text-gray-400' : row.type==='add'? 'text-green-400' : row.type==='del'? 'text-red-400' : 'text-yellow-300'}>
                {row.type==='add' && '+ '} {row.type==='del' && '- '} {row.type==='chg' && '~ '} {row.right || row.left}
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-2">
            <Button size="sm" className="bg-green-600">Commit</Button>
            <Button size="sm" variant="outline" className="border-gray-700">Create PR</Button>
          </div>
        </div>
      </div>
      <h3 className="text-sm font-semibold mt-4 mb-1">Timeline</h3>
      <div className="space-y-2">
        {commits.map(c => (
          <div key={c.id} className="flex items-start gap-2 text-xs border-b border-gray-800 pb-2">
            <div className="w-5 h-5 rounded-full bg-[#223038] flex items-center justify-center"><svg viewBox="0 0 24 24" className="h-3 w-3"><circle cx="12" cy="12" r="3"/></svg></div>
            <div className="flex-1">
              <div className="flex justify-between text-gray-300"><span>{c.title}</span><span className="text-gray-500">{c.at}</span></div>
              <div className="text-[11px] text-gray-500">{c.repo}{c.branch? ` • ${c.branch}`:''} • by {c.by}{c.pr? ` • PR #${c.pr}`:''}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

/******************** Collab ********************/
function CollabPanel(){
  const presence = [ { id:'u1', name:'Adrian', role:'Owner' }, { id:'u2', name:'Codex-Bot', role:'Agent' }, { id:'u3', name:'Sandra', role:'Reviewer' } ]
  const activity = [ { id:'a1', msg:'Shared session with Sandra', at:'06:55' } ]
  return (
    <section>
      <h2 className="text-sm font-semibold mb-2">Collaboration</h2>
      <div className="grid md:grid-cols-2 gap-2">
        <div className="bg-[#12181b] border border-gray-800 rounded p-3 text-xs">
          <div className="text-gray-400 mb-1">Presence</div>
          {presence.map(p => (
            <div key={p.id} className="flex justify-between bg-[#151b1d] rounded px-2 py-1 mb-1"><span>{p.name}</span><span className="text-[11px] text-gray-500">{p.role}</span></div>
          ))}
        </div>
        <div className="bg-[#12181b] border border-gray-800 rounded p-3 text-xs">
          <div className="text-gray-400 mb-1">Activity</div>
          {activity.map(a => (
            <div key={a.id} className="flex justify-between px-2 py-1 bg-[#151b1d] rounded mb-1"><span>{a.msg}</span><span className="text-[11px] text-gray-500">{a.at}</span></div>
          ))}
          <div className="flex gap-2 mt-2">
            <Button size="sm" className="bg-[#22292c] border border-gray-700">Invite Reviewer</Button>
            <Button size="sm" variant="outline" className="border-gray-700">Share Session</Button>
          </div>
        </div>
      </div>
    </section>
  )
}

/******************** Settings: Channels + Self‑test ********************/
function SettingsPanel({ metrics }:{ metrics:{ cpu:number; mem:number; ping:string } }){
  const tests = useMemo(()=>runTests(),[])
  const passed = tests.every(t=>t.pass)
  return (
    <section className="text-xs space-y-3">
      <div className="bg-[#12181b] border border-gray-800 rounded p-3">
        <div className="text-gray-400 mb-1">Environment</div>
        <select className="bg-[#1a2124] border border-gray-700 rounded w-full p-1">
          <option>Production</option><option>Staging</option><option>Dev</option>
        </select>
        <div className="text-[11px] text-gray-500 mt-2">CPU {Math.round(metrics.cpu)}% • MEM {Math.round(metrics.mem)}MB • Ping {metrics.ping}</div>
      </div>
      <div className="bg-[#12181b] border border-gray-800 rounded p-3">
        <div className="text-gray-400 mb-2">Self‑Test</div>
        {tests.map((t,i)=>(<div key={i} className={t.pass? 'text-emerald-400':'text-red-400'}>• {t.name}</div>))}
        <div className={`mt-1 ${passed? 'text-emerald-400':'text-red-400'}`}>{passed? 'All tests passed':'Some tests failed'}</div>
      </div>
    </section>
  )
}

// Expanded tests including diffLines cases
function runTests(){
  const t=(n:string,c:any)=>({name:n,pass:!!c})
  const eq = diffLines('a\nB','a\nB').every(x=>x.type==='eq')
  const add = diffLines('a','a\nB').some(x=>x.type==='add')
  const del = diffLines('a\nB','a').some(x=>x.type==='del')
  const chg = diffLines('a\nB','a\nC').some(x=>x.type==='chg')
  const trailing = diffLines('a\n','a').some(x=>x.type==='del')
  return [
    t('URL valid',validImageUrl('https://x.com/a.png')),
    t('Reject bad',!validImageUrl('ftp://bad')),
    t('Runtime API', typeof chrome==='undefined' || !!(chrome as any)?.runtime?.sendMessage),
    t('diffLines eq', eq),
    t('diffLines add', add),
    t('diffLines del', del),
    t('diffLines chg', chg),
    t('diffLines trailing newline', trailing)
  ]
}

/******************** Drawer + FAB ********************/
function QuickDrawer(){
  const [open, setOpen] = useState(false)
  const logs = [
    { id:1, msg:'Merge completed successfully', at:'07:08' },
    { id:2, msg:'Job stalled warning', at:'06:52' }
  ]
  return (
    <div className={`fixed right-0 top-[56px] bottom-0 bg-[#0d1214]/95 border-l border-gray-800 w-64 transition-transform duration-300 ${open? 'translate-x-0':'translate-x-full'}`}>
      <div className="flex justify-between items-center p-2 border-b border-gray-800 text-xs">
        <span>Quick Logs</span>
        <Button size="sm" variant="ghost" onClick={()=>setOpen(o=>!o)}>{open? '→':'←'}</Button>
      </div>
      <div className="p-2 text-[11px] overflow-auto h-full">
        {logs.map(l => (
          <div key={l.id} className="text-gray-300 border-b border-gray-800 py-1"><span className="text-gray-500 mr-1">[{l.at}]</span>{l.msg}</div>
        ))}
      </div>
    </div>
  )
}

function ActionFAB(){
  const [open, setOpen] = useState(false)
  return (
    <div className="fixed bottom-4 right-4">
      <Button size="icon" className="rounded-full bg-green-600 h-10 w-10" onClick={()=>setOpen(o=>!o)}>{open? '×':'+'}</Button>
      {open && (
        <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} className="flex flex-col gap-2 mt-2 text-xs">
          <Button size="sm" className="bg-[#22292c] border border-gray-700">New Repo</Button>
          <Button size="sm" className="bg-[#22292c] border border-gray-700">Diff</Button>
          <Button size="sm" className="bg-[#22292c] border border-gray-700">Invite</Button>
        </motion.div>
      )}
    </div>
  )
}