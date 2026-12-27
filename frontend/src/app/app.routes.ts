import { Routes } from '@angular/router';
import { MembersPage } from './pages/admin/members/members';
import { ConfirmEmailPage } from './pages/confirm-email/confirm-email';
import { SignUpPage } from './pages/sign-up/sign-up';

export const routes: Routes = [
  // Sito pubblico: si apre sul form.
  { path: '', component: SignUpPage },
  // Aperta dal pulsante "Conferma la tua email" nell'email.
  { path: 'conferma', component: ConfirmEmailPage },
  // Area riservata: nessun link dal sito pubblico, ci si arriva con l'indirizzo.
  { path: 'admin/soci', component: MembersPage },
  { path: 'admin', redirectTo: 'admin/soci' },
  { path: '**', redirectTo: '' },
];
