import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Socio {
  id: number;
  nome: string;
  // Vuota per i soci inseriti prima che esistesse il campo email.
  email: string | null;
  // Date in formato ISO, con il fuso orario. dataCreazione: quando e' arrivata la richiesta.
  dataCreazione: string;
  emailConfermata: boolean;
  dataConferma: string | null;
  // Falso per i soci inseriti prima che esistesse la conferma dell'email.
  confermaPrevista: boolean;
}

// Risposta all'inserimento: il socio salvato e se l'email di conferma e' partita.
export interface SocioCreato {
  socio: Socio;
  emailInviata: boolean;
}

// Risposta alla conferma dal link dell'email.
export interface EmailConfermata {
  nome: string;
  giaConfermata: boolean;
}

@Injectable({ providedIn: 'root' })
export class SocioService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/soci`;

  // Token "non sono un robot" nell'intestazione: il server sveglia il database solo dopo il controllo.
  getSoci(tokenAntiRobot: string): Observable<Socio[]> {
    return this.http.get<Socio[]>(this.apiUrl, { headers: { 'X-AntiRobot': tokenAntiRobot } });
  }

  creaSocio(nome: string, email: string, tokenAntiRobot: string): Observable<SocioCreato> {
    return this.http.post<SocioCreato>(this.apiUrl, { nome, email, tokenAntiRobot });
  }

  confermaEmail(codice: string, tokenAntiRobot: string): Observable<EmailConfermata> {
    return this.http.post<EmailConfermata>(`${this.apiUrl}/conferma`, { codice, tokenAntiRobot });
  }
}
