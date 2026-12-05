import { Routes } from '@angular/router';
import { SociPage } from './pages/admin/soci/soci';
import { IscrizionePage } from './pages/iscrizione/iscrizione';

export const routes: Routes = [
  // Sito pubblico: si apre sul form.
  { path: '', component: IscrizionePage },
  // Area riservata: nessun link dal sito pubblico, ci si arriva con l'indirizzo.
  { path: 'admin/soci', component: SociPage },
  { path: 'admin', redirectTo: 'admin/soci' },
  { path: '**', redirectTo: '' },
];
