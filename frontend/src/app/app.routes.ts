import { Routes } from '@angular/router';
import { SociPage } from './pages/admin/soci/soci';
import { ConfermaPage } from './pages/conferma/conferma';
import { IscrizionePage } from './pages/iscrizione/iscrizione';

export const routes: Routes = [
  // Sito pubblico: si apre sul form.
  { path: '', component: IscrizionePage },
  // Aperta dal pulsante "Conferma la tua email" nell'email.
  { path: 'conferma', component: ConfermaPage },
  // Area riservata: nessun link dal sito pubblico, ci si arriva con l'indirizzo.
  { path: 'admin/soci', component: SociPage },
  { path: 'admin', redirectTo: 'admin/soci' },
  { path: '**', redirectTo: '' },
];
