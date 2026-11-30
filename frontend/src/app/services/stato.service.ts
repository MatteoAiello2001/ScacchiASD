import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

// Ping al database (/api/stato): risponde quando il database e' pronto.
// Lo usa solo la schermata "Caricamento app" all'apertura del sito.
@Injectable({ providedIn: 'root' })
export class StatoService {
  private readonly http = inject(HttpClient);

  attendiServizio(): Observable<unknown> {
    return this.http.get(`${environment.apiBaseUrl}/stato`);
  }
}
