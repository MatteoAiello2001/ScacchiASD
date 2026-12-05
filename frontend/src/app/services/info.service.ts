import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { environment } from '../../environments/environment';

// Ambiente (Development, Staging, Production), versione e impostazioni, letti dal backend.
export interface InfoApp {
  ambiente: string;
  versione: string;
  // Chiave pubblica del riquadro "non sono un robot" (Cloudflare Turnstile).
  chiaveAntiRobot: string;
  // False dove la lista dei soci e' spenta (prod, finche' non c'e' il login).
  areaRiservata: boolean;
}

@Injectable({ providedIn: 'root' })
export class InfoService {
  private readonly http = inject(HttpClient);

  // Una sola chiamata per tutto il sito: header, form e area riservata condividono la risposta.
  private readonly info$ = this.http
    .get<InfoApp>(`${environment.apiBaseUrl}/info`)
    .pipe(shareReplay({ bufferSize: 1, refCount: false }));

  getInfo(): Observable<InfoApp> {
    return this.info$;
  }
}
