import {createRoot} from 'react-dom/client';
import './roam-theme.css';
import './roam-kit.css';
import './kit-tokens.css';
import {PublicTournament} from './PublicTournament';
import data from './demo-tournament-data.json';

/* The published demo of the public tournament page: the same component the app
   renders, filled from a recorded fixture instead of the API. */
createRoot(document.getElementById('root')!).render(
 <PublicTournament id={(data as {tournament:{id:string}}).tournament.id} demoData={data as never}/>
);
