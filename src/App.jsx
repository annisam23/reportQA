import { useState, useEffect, useRef, useCallback } from "react";

/* ─── constants ─────────────────────────────────────────── */
const COLORS = ["#f87171","#fb923c","#4ade80","#60a5fa","#c084fc","#34d399","#f472b6","#e2e8f0"];
const TYPES  = ["bug","enhancement","new","open"];
const STORAGE_KEY = "qa_v5";

function load() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { projects:[], issues:{} }; }
  catch { return { projects:[], issues:{} }; }
}
function persist(d) { localStorage.setItem(STORAGE_KEY, JSON.stringify(d)); }

/* ─── helpers ───────────────────────────────────────────── */
function groupByDate(issues) {
  const g = {};
  [...issues].reverse().forEach(i => {
    const k = new Date(i.ts).toLocaleDateString("id-ID",{day:"2-digit",month:"long",year:"numeric"});
    (g[k] = g[k]||[]).push(i);
  });
  return g;
}

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }

/* ─── styles ────────────────────────────────────────────── */
const G = `
  @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@300;400;500;600&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin:0; padding:0; }
  :root {
    --bg:#0c0c0d; --s1:#111113; --s2:#18181b; --s3:#1f1f23; --s4:#27272c;
    --b1:rgba(255,255,255,0.06); --b2:rgba(255,255,255,0.10); --b3:rgba(255,255,255,0.17);
    --t1:#f4f1ec; --t2:#a8a49e; --t3:#5a5754;
    --bug:#f87171; --bug-d:rgba(248,113,113,0.13); --bug-l:rgba(248,113,113,0.28);
    --enh:#fb923c; --enh-d:rgba(251,146,60,0.13);  --enh-l:rgba(251,146,60,0.28);
    --new:#4ade80; --new-d:rgba(74,222,128,0.13);   --new-l:rgba(74,222,128,0.28);
    --opn:#60a5fa; --opn-d:rgba(96,165,250,0.13);   --opn-l:rgba(96,165,250,0.28);
  }
  html,body,#root { height:100%; }
  body { font-family:'Inter',sans-serif; background:var(--bg); color:var(--t1); -webkit-font-smoothing:antialiased; }
  ::-webkit-scrollbar { width:4px; }
  ::-webkit-scrollbar-track { background:transparent; }
  ::-webkit-scrollbar-thumb { background:var(--s4); border-radius:99px; }
`;

/* ─── COLOR PICKER ──────────────────────────────────────── */
function ColorPicker({ value, onChange }) {
  return (
    <div style={{display:"flex",gap:7,flexWrap:"wrap",marginBottom:16}}>
      {COLORS.map(c => (
        <div key={c} onClick={()=>onChange(c)} style={{
          width:22,height:22,borderRadius:"50%",background:c,cursor:"pointer",
          border: c===value ? "2.5px solid var(--t1)" : "2px solid transparent",
          transition:"transform .12s",transform: c===value?"scale(1.15)":"scale(1)"
        }}/>
      ))}
    </div>
  );
}

/* ─── MODAL ──────────────────────────────────────────────── */
function Modal({ open, onClose, title, children }) {
  useEffect(()=>{
    const fn = e=>{ if(e.key==="Escape") onClose(); };
    if(open) document.addEventListener("keydown",fn);
    return ()=>document.removeEventListener("keydown",fn);
  },[open,onClose]);

  if(!open) return null;
  return (
    <div onClick={e=>{ if(e.target===e.currentTarget) onClose(); }} style={{
      position:"fixed",inset:0,background:"rgba(0,0,0,0.65)",
      backdropFilter:"blur(5px)",zIndex:100,display:"flex",
      alignItems:"center",justifyContent:"center"
    }}>
      <div style={{
        background:"var(--s2)",border:"1px solid var(--b2)",borderRadius:14,
        padding:"22px 22px 20px",width:390,
        boxShadow:"0 24px 60px rgba(0,0,0,0.55),0 0 0 1px rgba(255,255,255,0.04)"
      }}>
        <div style={{fontSize:13,fontWeight:500,color:"var(--t1)",marginBottom:16}}>{title}</div>
        {children}
      </div>
    </div>
  );
}

const MI = { width:"100%", fontFamily:"'Inter',sans-serif", fontSize:13,
  border:"1px solid var(--b2)", borderRadius:7, padding:"8px 10px",
  background:"var(--s3)", color:"var(--t1)", outline:"none", display:"block",
  marginBottom:10, lineHeight:1.5 };

const ModalFoot = ({onCancel, onSave, saveLabel="Simpan"}) => (
  <div style={{display:"flex",gap:8,justifyContent:"flex-end",marginTop:4}}>
    <button onClick={onCancel} style={{
      fontFamily:"'Inter',sans-serif",fontSize:12,fontWeight:500,
      padding:"7px 14px",border:"1px solid var(--b2)",borderRadius:7,
      background:"none",cursor:"pointer",color:"var(--t2)"
    }}>Batal</button>
    <button onClick={onSave} style={{
      fontFamily:"'Inter',sans-serif",fontSize:12,fontWeight:500,
      padding:"7px 16px",background:"var(--t1)",color:"var(--bg)",
      border:"none",borderRadius:7,cursor:"pointer"
    }}>{saveLabel}</button>
  </div>
);

/* ─── TAG ────────────────────────────────────────────────── */
const TAG_STYLE = {
  bug:        {background:"var(--bug-d)",color:"var(--bug)",border:"1px solid var(--bug-l)"},
  enhancement:{background:"var(--enh-d)",color:"var(--enh)",border:"1px solid var(--enh-l)"},
  new:        {background:"var(--new-d)",color:"var(--new)",border:"1px solid var(--new-l)"},
  open:       {background:"var(--opn-d)",color:"var(--opn)",border:"1px solid var(--opn-l)"},
};
const BORDER_COLOR = { bug:"var(--bug-l)", enhancement:"var(--enh-l)", new:"var(--new-l)", open:"var(--opn-l)" };

function Tag({ type }) {
  return (
    <span style={{
      fontFamily:"'IBM Plex Mono',monospace",fontSize:10,fontWeight:500,
      padding:"2px 7px",borderRadius:4,...(TAG_STYLE[type]||{})
    }}>{type}</span>
  );
}

/* ─── ISSUE CARD ─────────────────────────────────────────── */
function IssueCard({ issue, onToggle, onEdit, onDelete }) {
  const [hovered, setHovered] = useState(false);
  const t = new Date(issue.ts).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"});

  return (
    <div
      onMouseEnter={()=>setHovered(true)}
      onMouseLeave={()=>setHovered(false)}
      style={{
        background: hovered && !issue.done ? "var(--s3)" : "var(--s2)",
        border:`1px solid ${hovered?"var(--b2)":"var(--b1)"}`,
        borderLeft: issue.done ? "1px solid var(--b1)" : `2px solid ${BORDER_COLOR[issue.type]||"var(--b1)"}`,
        borderRadius:8, padding:"11px 13px", marginBottom:5,
        display:"flex", alignItems:"flex-start", gap:10,
        opacity: issue.done ? 0.45 : 1, transition:"all .12s"
      }}
    >
      {/* checkbox */}
      <button onClick={()=>onToggle(issue.id)} style={{
        width:15,height:15,borderRadius:4,flexShrink:0,marginTop:2,cursor:"pointer",
        border: issue.done ? "1.5px solid var(--t1)" : "1.5px solid var(--b3)",
        background: issue.done ? "var(--t1)" : "none",
        position:"relative",transition:"all .1s"
      }}>
        {issue.done && (
          <span style={{
            position:"absolute",top:0,left:3,width:4,height:7,
            borderRight:"1.5px solid var(--bg)",borderBottom:"1.5px solid var(--bg)",
            transform:"rotate(43deg)"
          }}/>
        )}
      </button>

      {/* body */}
      <div style={{flex:1,minWidth:0}}>
        <div style={{
          fontSize:13,lineHeight:1.55,color:"var(--t1)",
          textDecoration: issue.done ? "line-through" : "none",
          color: issue.done ? "var(--t2)" : "var(--t1)"
        }}>{issue.text}</div>
        <div style={{display:"flex",alignItems:"center",gap:6,marginTop:5,flexWrap:"wrap"}}>
          <Tag type={issue.type}/>
          <span style={{fontFamily:"'IBM Plex Mono',monospace",fontSize:10,color:"var(--t3)"}}>{t}</span>
        </div>
      </div>

      {/* actions */}
      <div style={{
        display:"flex",gap:2,alignItems:"center",flexShrink:0,
        opacity: hovered ? 1 : 0, transition:"opacity .1s"
      }}>
        <IconBtn onClick={()=>onEdit(issue.id)}>✎</IconBtn>
        <IconBtn danger onClick={()=>onDelete(issue.id)}>×</IconBtn>
      </div>
    </div>
  );
}

function IconBtn({ onClick, danger, children }) {
  const [h, setH] = useState(false);
  return (
    <button onClick={onClick}
      onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
      style={{
        background: h ? "var(--s4)" : "none", border:"none", cursor:"pointer",
        color: h ? (danger?"var(--bug)":"var(--t1)") : "var(--t3)",
        width:24,height:24,borderRadius:5,fontSize:13,
        display:"flex",alignItems:"center",justifyContent:"center",
        transition:"all .1s"
      }}
    >{children}</button>
  );
}

/* ─── SIDEBAR PROJECT ITEM ───────────────────────────────── */
function ProjectItem({ project, active, openCount, onSelect, onEdit, onDelete }) {
  const [h, setH] = useState(false);
  return (
    <div
      onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
      onClick={()=>onSelect(project.id)}
      style={{
        display:"flex",alignItems:"center",gap:9,
        padding:"7px 10px 7px 16px",
        fontSize:12.5,cursor:"pointer",
        color: active||h ? "var(--t1)" : "var(--t2)",
        background: active||h ? "var(--s2)" : "none",
        borderLeft: active ? "2px solid var(--t1)" : "2px solid transparent",
        fontWeight: active ? 500 : 400,
        transition:"all .1s", userSelect:"none"
      }}
    >
      <span style={{width:6,height:6,borderRadius:"50%",background:project.color,flexShrink:0}}/>
      <span style={{flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{project.name}</span>
      <div style={{display:"flex",alignItems:"center",gap:2,flexShrink:0,opacity:h||active?1:0,transition:"opacity .1s"}}>
        {openCount > 0 && (
          <span style={{fontFamily:"'IBM Plex Mono',monospace",fontSize:10,color:"var(--t3)",minWidth:16,textAlign:"right",marginRight:2}}>
            {openCount}
          </span>
        )}
        <ProjBtn onClick={e=>{e.stopPropagation();onEdit(project.id);}}>✎</ProjBtn>
        <ProjBtn danger onClick={e=>{e.stopPropagation();onDelete(project.id);}}>×</ProjBtn>
      </div>
    </div>
  );
}

function ProjBtn({ onClick, danger, children }) {
  const [h, setH] = useState(false);
  return (
    <button onClick={onClick}
      onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
      style={{
        background: h ? "var(--s4)" : "none", border:"none", cursor:"pointer",
        color: h ? (danger?"var(--bug)":"var(--t1)") : "var(--t3)",
        width:20,height:20,borderRadius:4,fontSize:11,
        display:"flex",alignItems:"center",justifyContent:"center",
        transition:"all .1s"
      }}
    >{children}</button>
  );
}

/* ─── STATS PILLS ────────────────────────────────────────── */
function StatsPills({ issues }) {
  const c = {bug:0,enhancement:0,new:0,open:0,done:0};
  issues.forEach(i=>{ c[i.type]&&c[i.type]++; if(i.done) c.done++; });
  const pills = [
    {key:"bug",       label:`bug ${c.bug}`,   s:{background:"var(--bug-d)",color:"var(--bug)",border:"1px solid var(--bug-l)"}},
    {key:"enhancement",label:`enh ${c.enhancement}`,s:{background:"var(--enh-d)",color:"var(--enh)",border:"1px solid var(--enh-l)"}},
    {key:"new",       label:`new ${c.new}`,   s:{background:"var(--new-d)",color:"var(--new)",border:"1px solid var(--new-l)"}},
    {key:"open",      label:`open ${c.open}`, s:{background:"var(--opn-d)",color:"var(--opn)",border:"1px solid var(--opn-l)"}},
    {key:"done",      label:`done ${c.done}`, s:{background:"var(--s3)",color:"var(--t3)",border:"1px solid var(--b1)"}},
  ].filter(p=>{ const n=parseInt(p.label.split(" ")[1]); return n>0; });

  if(!pills.length) return null;
  return (
    <div style={{
      margin:"0 10px 10px",padding:"8px 10px",
      background:"var(--s2)",border:"1px solid var(--b1)",borderRadius:8,
      display:"flex",flexWrap:"wrap",gap:5
    }}>
      {pills.map(p=>(
        <span key={p.key} style={{
          fontFamily:"'IBM Plex Mono',monospace",fontSize:10,fontWeight:500,
          padding:"2px 7px",borderRadius:4,...p.s
        }}>{p.label}</span>
      ))}
    </div>
  );
}

/* ─── MAIN APP ───────────────────────────────────────────── */
export default function App() {
  const [data, setData]             = useState(load);
  const [activeId, setActiveId]     = useState(null);
  const [filter, setFilter]         = useState("all");
  const [copied, setCopied]         = useState(false);

  // modals
  const [addProjOpen, setAddProjOpen]   = useState(false);
  const [editProjOpen, setEditProjOpen] = useState(false);
  const [editIssueOpen, setEditIssueOpen] = useState(false);

  // form state
  const [newText, setNewText]         = useState("");
  const [newType, setNewType]         = useState("bug");
  const [addProjName, setAddProjName] = useState("");
  const [addProjColor, setAddProjColor] = useState(COLORS[7]);
  const [editProjId, setEditProjId]   = useState(null);
  const [editProjName, setEditProjName] = useState("");
  const [editProjColor, setEditProjColor] = useState(COLORS[7]);
  const [editIssueId, setEditIssueId] = useState(null);
  const [editIssueText, setEditIssueText] = useState("");
  const [editIssueType, setEditIssueType] = useState("bug");

  const newTextRef = useRef();

  // persist on change
  useEffect(()=>{ persist(data); },[data]);

  // auto-select first project
  useEffect(()=>{
    if(!activeId && data.projects.length>0) setActiveId(data.projects[0].id);
  },[]);

  const activeProject = data.projects.find(p=>p.id===activeId);
  const allIssues     = activeId ? (data.issues[activeId]||[]) : [];
  const filtered      = filter==="open" ? allIssues.filter(i=>!i.done)
                      : filter==="done" ? allIssues.filter(i=>i.done)
                      : allIssues;
  const grouped       = groupByDate(filtered);

  /* project actions */
  function saveNewProject() {
    if(!addProjName.trim()) return;
    const id = uid();
    setData(d=>({
      projects:[...d.projects,{id,name:addProjName.trim(),color:addProjColor}],
      issues:{...d.issues,[id]:[]}
    }));
    setAddProjOpen(false); setAddProjName(""); setAddProjColor(COLORS[7]);
    setActiveId(id);
  }

  function saveEditProject() {
    if(!editProjName.trim()||!editProjId) return;
    setData(d=>({...d, projects:d.projects.map(p=>p.id===editProjId?{...p,name:editProjName.trim(),color:editProjColor}:p)}));
    setEditProjOpen(false);
  }

  function deleteProject(id) {
    if(!confirm("Hapus project ini beserta semua issue-nya?")) return;
    setData(d=>{
      const {[id]:_,...issues}=d.issues;
      return {...d,projects:d.projects.filter(p=>p.id!==id),issues};
    });
    if(activeId===id) setActiveId(null);
  }

  /* issue actions */
  function addIssue() {
    if(!newText.trim()||!activeId) return;
    const issue={id:uid(),text:newText.trim(),type:newType,done:false,ts:Date.now()};
    setData(d=>({...d,issues:{...d.issues,[activeId]:[...(d.issues[activeId]||[]),issue]}}));
    setNewText("");
    newTextRef.current?.focus();
  }

  function toggleDone(id) {
    setData(d=>({...d,issues:{...d.issues,[activeId]:d.issues[activeId].map(i=>i.id===id?{...i,done:!i.done}:i)}}));
  }

  function deleteIssue(id) {
    setData(d=>({...d,issues:{...d.issues,[activeId]:d.issues[activeId].filter(i=>i.id!==id)}}));
  }

  function saveEditIssue() {
    if(!editIssueText.trim()||!editIssueId) return;
    setData(d=>({...d,issues:{...d.issues,[activeId]:d.issues[activeId].map(i=>i.id===editIssueId?{...i,text:editIssueText.trim(),type:editIssueType}:i)}}));
    setEditIssueOpen(false);
  }

  function copyAll() {
    if(!activeProject) return;
    const issues = filter==="open" ? allIssues.filter(i=>!i.done)
                 : filter==="done" ? allIssues.filter(i=>i.done)
                 : allIssues;
    const lines = issues.map(i=>`- [${i.type}] ${i.text}${i.done?" (done)":""}`).join("\n");
    const text = `${activeProject.name}\n${new Date().toLocaleDateString("id-ID")}\n\n${lines}`;
    navigator.clipboard.writeText(text).then(()=>{
      setCopied(true); setTimeout(()=>setCopied(false),1800);
    });
  }

  /* ─── render ─────────────────────────────── */
  return (
    <>
      <style>{G}</style>
      <div style={{display:"flex",minHeight:"100vh",width:"100%"}}>

        {/* ── SIDEBAR ── */}
        <div style={{
          width:248,minHeight:"100vh",background:"var(--s1)",
          borderRight:"1px solid var(--b1)",display:"flex",flexDirection:"column",
          flexShrink:0,position:"fixed",top:0,left:0,bottom:0
        }}>
          {/* brand */}
          <div style={{padding:"20px 16px 16px",borderBottom:"1px solid var(--b1)"}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <div style={{width:28,height:28,background:"var(--t1)",borderRadius:7,
                display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <rect x="1" y="1" width="5" height="5" rx="1" fill="#0c0c0d"/>
                  <rect x="8" y="1" width="5" height="5" rx="1" fill="#0c0c0d"/>
                  <rect x="1" y="8" width="5" height="5" rx="1" fill="#0c0c0d"/>
                  <rect x="8" y="10" width="5" height="2" rx="1" fill="#0c0c0d"/>
                  <rect x="10" y="8" width="2" height="5" rx="1" fill="#0c0c0d"/>
                </svg>
              </div>
              <div>
                <div style={{fontFamily:"'IBM Plex Mono',monospace",fontSize:11,fontWeight:500,
                  letterSpacing:"0.14em",textTransform:"uppercase",lineHeight:1}}>QA Notes</div>
                <div style={{fontSize:11,color:"var(--t3)",marginTop:3}}>bug tracker</div>
              </div>
            </div>
          </div>

          {/* nav label */}
          <div style={{fontFamily:"'IBM Plex Mono',monospace",fontSize:9,letterSpacing:"0.16em",
            textTransform:"uppercase",color:"var(--t3)",padding:"14px 16px 5px"}}>Projects</div>

          {/* project list */}
          <div style={{flex:1,overflowY:"auto",paddingBottom:6}}>
            {data.projects.map(p=>(
              <ProjectItem key={p.id} project={p}
                active={p.id===activeId}
                openCount={(data.issues[p.id]||[]).filter(i=>!i.done).length}
                onSelect={setActiveId}
                onEdit={id=>{ const proj=data.projects.find(x=>x.id===id); setEditProjId(id); setEditProjName(proj.name); setEditProjColor(proj.color); setEditProjOpen(true); }}
                onDelete={deleteProject}
              />
            ))}
          </div>

          {/* stats */}
          {activeId && <StatsPills issues={allIssues}/>}

          {/* add project */}
          <button onClick={()=>{setAddProjName("");setAddProjColor(COLORS[7]);setAddProjOpen(true);}} style={{
            margin:"0 10px 14px",padding:"7px 11px",
            border:"1px dashed var(--b2)",borderRadius:8,background:"none",
            fontSize:12,color:"var(--t3)",cursor:"pointer",
            fontFamily:"'Inter',sans-serif",textAlign:"left",
            transition:"all .12s",width:"calc(100% - 20px)"
          }}
            onMouseEnter={e=>{e.currentTarget.style.color="var(--t1)";e.currentTarget.style.borderColor="var(--b3)";e.currentTarget.style.background="var(--s2)";}}
            onMouseLeave={e=>{e.currentTarget.style.color="var(--t3)";e.currentTarget.style.borderColor="var(--b2)";e.currentTarget.style.background="none";}}
          >+ New project</button>
        </div>

        {/* ── MAIN ── */}
        <div style={{marginLeft:248,flex:1,display:"flex",flexDirection:"column",minHeight:"100vh"}}>

          {/* topbar */}
          <div style={{
            background:"var(--s1)",borderBottom:"1px solid var(--b1)",
            padding:"12px 28px",display:"flex",alignItems:"center",gap:12,
            position:"sticky",top:0,zIndex:10,backdropFilter:"blur(8px)"
          }}>
            <div style={{fontSize:13,fontWeight:activeProject?500:400,
              color:activeProject?"var(--t1)":"var(--t3)",flex:1,letterSpacing:"-0.01em"}}>
              {activeProject?.name || "Select a project"}
            </div>

            {/* filter */}
            <div style={{display:"flex",gap:3}}>
              {["all","open","done"].map(f=>(
                <FilterBtn key={f} active={filter===f} onClick={()=>setFilter(f)}>
                  {f==="all"?"All":f==="open"?"Open":"Done"}
                </FilterBtn>
              ))}
            </div>

            {/* copy */}
            <button onClick={copyAll} style={{
              fontSize:11,fontWeight:500,padding:"5px 12px",
              border:"1px solid var(--b2)",borderRadius:6,background:"none",cursor:"pointer",
              color:"var(--t2)",fontFamily:"'Inter',sans-serif",transition:"all .1s",
              display:"flex",alignItems:"center",gap:5
            }}
              onMouseEnter={e=>{e.currentTarget.style.color="var(--t1)";e.currentTarget.style.background="var(--s3)";}}
              onMouseLeave={e=>{e.currentTarget.style.color="var(--t2)";e.currentTarget.style.background="none";}}
            >
              {copied
                ? <><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M2 6l3 3 5-5" strokeLinecap="round" strokeLinejoin="round"/></svg>Tersalin!</>
                : <><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="4" y="4" width="7" height="7" rx="1.5"/><path d="M1 8V2a1 1 0 0 1 1-1h6" strokeLinecap="round"/></svg>Copy WA</>
              }
            </button>
          </div>

          {/* content */}
          {!activeProject ? (
            <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",padding:40}}>
              <div style={{textAlign:"center",maxWidth:300}}>
                <div style={{width:48,height:48,background:"var(--s2)",border:"1px solid var(--b2)",
                  borderRadius:12,margin:"0 auto 16px",display:"flex",alignItems:"center",justifyContent:"center"}}>
                  <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                    <rect x="3" y="5" width="16" height="14" rx="2" stroke="#5a5754" strokeWidth="1.5"/>
                    <path d="M7 9h8M7 12h5" stroke="#5a5754" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                </div>
                <div style={{fontSize:14,fontWeight:500,marginBottom:6}}>Pilih atau buat project</div>
                <div style={{fontSize:12.5,color:"var(--t3)",lineHeight:1.6}}>Semua catatan bug dan issue disimpan di browser kamu.</div>
              </div>
            </div>
          ) : (
            <div style={{padding:"24px 28px",maxWidth:800}}>

              {/* add issue form */}
              <div style={{
                background:"var(--s2)",border:"1px solid var(--b2)",borderRadius:10,
                padding:14,marginBottom:24,display:"flex",flexDirection:"column",gap:10
              }}>
                <textarea ref={newTextRef} value={newText}
                  onChange={e=>setNewText(e.target.value)}
                  onKeyDown={e=>{ if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)) addIssue(); }}
                  placeholder="Deskripsikan bug atau issue… (Ctrl+Enter untuk simpan)"
                  rows={2}
                  style={{...MI,marginBottom:0,resize:"vertical",fontFamily:"'Inter',sans-serif"}}
                />
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <select value={newType} onChange={e=>setNewType(e.target.value)} style={{
                    fontFamily:"'IBM Plex Mono',monospace",fontSize:11,
                    border:"1px solid var(--b2)",borderRadius:7,padding:"8px 9px",
                    background:"var(--s3)",color:"var(--t2)",outline:"none",cursor:"pointer"
                  }}>
                    {TYPES.map(t=><option key={t} value={t}>{t}</option>)}
                  </select>
                  <div style={{flex:1}}/>
                  <button onClick={addIssue} style={{
                    fontFamily:"'Inter',sans-serif",fontSize:12,fontWeight:500,
                    padding:"8px 18px",background:"var(--t1)",color:"var(--bg)",
                    border:"none",borderRadius:7,cursor:"pointer",transition:"opacity .12s"
                  }}>+ Tambah</button>
                </div>
              </div>

              {/* issue list */}
              {filtered.length===0 ? (
                <div style={{textAlign:"center",padding:"56px 0 48px",color:"var(--t3)"}}>
                  <div style={{fontSize:28,marginBottom:10,opacity:.4}}>📋</div>
                  <div style={{fontSize:13,color:"var(--t2)",marginBottom:4}}>Belum ada issue</div>
                  <div style={{fontSize:12,color:"var(--t3)"}}>Tambah issue baru di atas</div>
                </div>
              ) : (
                Object.entries(grouped).map(([date,items])=>(
                  <div key={date} style={{marginBottom:22}}>
                    <div style={{
                      fontFamily:"'IBM Plex Mono',monospace",fontSize:9.5,
                      color:"var(--t3)",letterSpacing:"0.12em",textTransform:"uppercase",
                      marginBottom:8,display:"flex",alignItems:"center",gap:8
                    }}>
                      {date}
                      <div style={{flex:1,height:1,background:"var(--b1)"}}/>
                    </div>
                    {items.map(issue=>(
                      <IssueCard key={issue.id} issue={issue}
                        onToggle={toggleDone}
                        onEdit={id=>{ const iss=allIssues.find(x=>x.id===id); setEditIssueId(id); setEditIssueText(iss.text); setEditIssueType(iss.type); setEditIssueOpen(true); }}
                        onDelete={deleteIssue}
                      />
                    ))}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── MODAL: ADD PROJECT ── */}
      <Modal open={addProjOpen} onClose={()=>setAddProjOpen(false)} title="New Project">
        <input autoFocus value={addProjName} onChange={e=>setAddProjName(e.target.value)}
          onKeyDown={e=>{ if(e.key==="Enter") saveNewProject(); }}
          placeholder="Nama project..." style={MI}/>
        <ColorPicker value={addProjColor} onChange={setAddProjColor}/>
        <ModalFoot onCancel={()=>setAddProjOpen(false)} onSave={saveNewProject} saveLabel="Buat"/>
      </Modal>

      {/* ── MODAL: EDIT PROJECT ── */}
      <Modal open={editProjOpen} onClose={()=>setEditProjOpen(false)} title="Edit Project">
        <input autoFocus value={editProjName} onChange={e=>setEditProjName(e.target.value)}
          onKeyDown={e=>{ if(e.key==="Enter") saveEditProject(); }}
          placeholder="Nama project..." style={MI}/>
        <ColorPicker value={editProjColor} onChange={setEditProjColor}/>
        <ModalFoot onCancel={()=>setEditProjOpen(false)} onSave={saveEditProject}/>
      </Modal>

      {/* ── MODAL: EDIT ISSUE ── */}
      <Modal open={editIssueOpen} onClose={()=>setEditIssueOpen(false)} title="Edit Issue">
        <textarea autoFocus value={editIssueText} onChange={e=>setEditIssueText(e.target.value)}
          onKeyDown={e=>{ if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)) saveEditIssue(); }}
          placeholder="Deskripsi issue..." rows={3}
          style={{...MI,resize:"vertical",fontFamily:"'Inter',sans-serif"}}/>
        <select value={editIssueType} onChange={e=>setEditIssueType(e.target.value)} style={{
          ...MI,fontFamily:"'IBM Plex Mono',monospace",fontSize:11,cursor:"pointer",
          color:"var(--t2)",marginBottom:14
        }}>
          {TYPES.map(t=><option key={t} value={t}>{t}</option>)}
        </select>
        <ModalFoot onCancel={()=>setEditIssueOpen(false)} onSave={saveEditIssue}/>
      </Modal>
    </>
  );
}

/* ─── filter button ──────────────────────────────────────── */
function FilterBtn({ active, onClick, children }) {
  const [h, setH] = useState(false);
  return (
    <button onClick={onClick}
      onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
      style={{
        fontSize:11,fontWeight:500,padding:"4px 11px",borderRadius:5,
        border:`1px solid ${active?"var(--t1)":"var(--b1)"}`,
        background: active ? "var(--t1)" : h ? "var(--s3)" : "none",
        cursor:"pointer",fontFamily:"'Inter',sans-serif",
        color: active ? "var(--bg)" : h ? "var(--t1)" : "var(--t2)",
        transition:"all .1s"
      }}
    >{children}</button>
  );
}
