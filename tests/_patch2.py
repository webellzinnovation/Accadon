import io
p = 'src/TournamentWorkspace.tsx'
s = io.open(p, encoding='utf-8').read()

# 1. import
old_imp = "import {DrawPanel} from './DrawPanel';"
assert s.count(old_imp) == 1, 'import anchor'
s = s.replace(old_imp, old_imp + "\nimport {MatchSheet} from './MatchSheet';")

# 2. FixtureRow takes an onOpen and its row opens the sheet
old_sig = "function FixtureRow({m,rounds,canManage,busy,save,courts}:{m:Match;rounds:number;canManage:boolean;busy:boolean;save:(id:string,body:{scheduled_at:string|null;court:string})=>void;courts:string[]}){"
new_sig = "function FixtureRow({m,rounds,canManage,busy,save,courts,onOpen}:{m:Match;rounds:number;canManage:boolean;busy:boolean;save:(id:string,body:{scheduled_at:string|null;court:string})=>void;courts:string[];onOpen?:(m:Match)=>void}){"
assert s.count(old_sig) == 1, 'fixture sig'
s = s.replace(old_sig, new_sig)

old_row = ' return <div className="tour-ws-fixture">'
new_row = " return <div className=\"tour-ws-fixture\" onClick={e=>{if(!onOpen)return;if((e.target as HTMLElement).closest('button,input,select'))return;onOpen(m)}}>"
assert s.count(old_row) == 1, 'fixture row'
s = s.replace(old_row, new_row)

old_use = "<FixtureRow key={m.id} m={m} rounds={totalRounds} canManage={canManage} busy={busy} save={(id,body)=>void saveFixture(id,body)} courts={courts}/>"
new_use = "<FixtureRow key={m.id} m={m} rounds={totalRounds} canManage={canManage} busy={busy} save={(id,body)=>void saveFixture(id,body)} courts={courts} onOpen={setSheetMatch}/>"
assert s.count(old_use) == 1, 'fixture use'
s = s.replace(old_use, new_use)

# 3. results row opens the sheet
old_tr = "<tbody>{allResults.map((m,i)=><tr key={i}>"
new_tr = "<tbody>{allResults.map((m,i)=><tr key={i} className=\"row-open\" onClick={()=>setSheetMatch(m)}>"
assert s.count(old_tr) == 1, 'results tr'
s = s.replace(old_tr, new_tr)

# 4. state + dialog
anchor = "  {tab==='results'?<section className=\"tour-page-card\">"
assert s.count(anchor) == 1, 'results anchor'
dialog = ("  {sheetMatch&&<AppDialog title={`${sheetMatch.player_a_name||'To be decided'} vs ${sheetMatch.player_b_name||'To be decided'}`} onClose={()=>setSheetMatch(null)}>\n"
          "   <MatchSheet match={sheetMatch} lastRound={totalRounds} sport={t.sport}/>\n"
          "  </AppDialog>}\n")
s = s.replace(anchor, dialog + anchor)
io.open(p, 'w', encoding='utf-8').write(s)
print('wired')
