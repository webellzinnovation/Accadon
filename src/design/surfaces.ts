/* ONE list of every surface and the design it is on. Converting a surface is one
   edit in this file plus its markup, and nothing else has to know:
   - the runtime reads it to set <html data-design="kit|legacy">, and the legacy
     stylesheets only match under [data-design="legacy"], so a converted surface
     cannot inherit an old rule at all;
   - tests/design-rules.mjs reads it to fail the build when a component whose
     surfaces are all converted still uses an old class or an off-palette colour.
   A component is only checked once every surface in it says kit, because a file
   with one converted tab and five old ones shares its classes between them. */
export type Design='kit'|'legacy';
export type Surface={id:string;component:string;design:Design;note?:string};

export const SURFACES:Surface[]=[
 /* Superadmin console, one tab at a time. */
 {id:'console:overview',component:'src/SuperConsole.tsx',design:'kit'},
 {id:'console:academies',component:'src/SuperConsole.tsx',design:'kit'},
 {id:'console:academy-detail',component:'src/SuperConsole.tsx',design:'kit'},
 {id:'console:plans',component:'src/SuperConsole.tsx',design:'kit'},
 {id:'console:tournaments',component:'src/SuperConsole.tsx',design:'kit'},
 {id:'console:users',component:'src/SuperConsole.tsx',design:'kit'},
 {id:'console:account',component:'src/SuperConsole.tsx',design:'kit'},
 /* Academy, coach, family, player and organizer workspace: the frame is old, the
   pages inside it are already on the kit, so the surfaces stay legacy until the
   frame is converted. */
 {id:'workspace:tournaments',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:seasons',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:entries',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:batches',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:players',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:assess',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:users',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:payments',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:notifications',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:subscription',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:website',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:requests',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:account',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:officiating',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:progress',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'workspace:activity',component:'src/LiveWorkspace.tsx',design:'kit'},
 /* the five academy pages that also exist at their own URL, outside the workspace */
 {id:'academy:dashboard',component:'src/AcademyStandalone.tsx',design:'kit'},
 {id:'academy:players',component:'src/AcademyStandalone.tsx',design:'kit'},
 {id:'academy:assessments',component:'src/AcademyStandalone.tsx',design:'kit'},
 {id:'academy:subscriptions',component:'src/AcademyStandalone.tsx',design:'kit'},
 {id:'academy:account',component:'src/AcademyStandalone.tsx',design:'kit'},
 {id:'parent:overview',component:'src/ParentWorkspace.tsx',design:'kit'},
 {id:'parent:profile',component:'src/ParentWorkspace.tsx',design:'kit'},
 {id:'parent:children',component:'src/ParentWorkspace.tsx',design:'kit'},
 {id:'parent:tournaments',component:'src/ParentWorkspace.tsx',design:'kit'},
 {id:'parent:academies',component:'src/ParentWorkspace.tsx',design:'kit'},
 {id:'parent:umpiring',component:'src/ParentWorkspace.tsx',design:'kit'},
 /* Public and tournament-run surfaces, converting in this order: home first,
   then the tournament list, the public tournament page, the academy site, the
   inquiry, the partner register and onboarding. The old stylesheets only match
   under [data-design="legacy"], so a surface is one or the other, never both. */
 {id:'public:home',component:'src/main.tsx',design:'kit'},
 /* routes the router serves that had no entry of their own */
 {id:'public:privacy',component:'src/main.tsx',design:'kit'},
 {id:'public:coming-soon',component:'src/main.tsx',design:'kit'},
 {id:'workspace:login',component:'src/LiveWorkspace.tsx',design:'kit'},
 {id:'design:system',component:'src/DesignSystem.tsx',design:'kit'},
 {id:'design:kit-v2',component:'src/KitV2.tsx',design:'kit'},
 {id:'public:tournaments',component:'src/TournamentsPage.tsx',design:'kit'},
 {id:'public:tournament',component:'src/PublicTournament.tsx',design:'kit'},
 {id:'public:site',component:'src/SitePage.tsx',design:'legacy',note:'the academy\'s published site renders the template the academy picked in Website; its colours, type and layout are the customer\'s, not the kit\'s'},
 {id:'public:inquiry',component:'src/InquiryForm.tsx',design:'kit'},
 {id:'public:partner',component:'src/PartnerRegister.tsx',design:'kit'},
 {id:'public:onboarding',component:'src/PartnerOnboarding.tsx',design:'kit'}
];

export const designOf=(id:string):Design=>SURFACES.find(s=>s.id===id)?.design??'legacy';
/* Components whose every surface is converted: the design check enforces these. */
export const convertedComponents=():string[]=>{
 const byComponent=new Map<string,Design[]>();
 for(const s of SURFACES){byComponent.set(s.component,[...(byComponent.get(s.component)||[]),s.design])}
 return Array.from(byComponent.entries()).filter(([,d])=>d.length>0&&d.every(x=>x==='kit')).map(([c])=>c);
};
