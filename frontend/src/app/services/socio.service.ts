import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Socio {
  id: number;
  nome: string;
  // Vuota per i soci inseriti prima che esistesse il campo email.
  email: string | null;
}

// Risposta all'inserimento: il socio salvato e se l'email e' partita.
export interface SocioCreato {
  socio: Socio;
  emailInviata: boolean;
}

@Injectable({ providedIn: 'root' })
export class SocioService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/soci`;

  getSoci(): Observable<Socio[]> {
    return this.http.get<Socio[]>(this.apiUrl);
  }

  creaSocio(nome: string, email: string, tokenAntiRobot: string): Observable<SocioCreato> {
    return this.http.post<SocioCreato>(this.apiUrl, { nome, email, tokenAntiRobot });
  }
}
