import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Member {
  id: number;
  fullName: string;
  // Vuota per i soci inseriti prima che esistesse il campo email.
  email: string | null;
  // Date in formato ISO, con il fuso orario. sysCreation: quando e' arrivata la richiesta.
  sysCreation: string;
  isEmailConfirmed: boolean;
  emailConfirmationDate: string | null;
  // Falso per i soci inseriti prima che esistesse la conferma dell'email.
  confirmationExpected: boolean;
}

// Risposta all'inserimento: il socio salvato e se l'email di conferma e' partita.
export interface MemberCreated {
  member: Member;
  emailSent: boolean;
}

// Risposta alla conferma dal link dell'email.
export interface EmailConfirmation {
  fullName: string;
  alreadyConfirmed: boolean;
}

@Injectable({ providedIn: 'root' })
export class MemberService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/members`;

  // Token "non sono un robot" nell'intestazione: il server sveglia il database solo dopo il controllo.
  getMembers(antiRobotToken: string): Observable<Member[]> {
    return this.http.get<Member[]>(this.apiUrl, { headers: { 'X-AntiRobot': antiRobotToken } });
  }

  createMember(fullName: string, email: string, antiRobotToken: string): Observable<MemberCreated> {
    return this.http.post<MemberCreated>(this.apiUrl, { fullName, email, antiRobotToken });
  }

  confirmEmail(code: string, antiRobotToken: string): Observable<EmailConfirmation> {
    return this.http.post<EmailConfirmation>(`${this.apiUrl}/confirm`, { code, antiRobotToken });
  }
}
