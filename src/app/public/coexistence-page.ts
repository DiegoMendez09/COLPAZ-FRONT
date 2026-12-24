import { Component, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { CoexistenceProtocol } from '../core/models';

@Component({
  selector: 'app-coexistence-page',
  template: `
    <div class="page-wrap">
      <div class="section-title">
        <h1>Convivencia escolar</h1>
        <hr />
        <p class="lead">Rutas de atención según la Ley 1620 de 2013, el Decreto 1075 de 2015 y el Manual Orientador de Boyacá.</p>
      </div>
      <p>El manual de convivencia institucional se solicita en <a href="mailto:quipamacoltecpaz@sedboyaca.gov.co">quipamacoltecpaz@sedboyaca.gov.co</a>.</p>
      <p><a href="http://sedboyaca.gov.co/manual-orientador/" target="_blank" rel="noreferrer">Consultar el Manual Orientador de Convivencia Escolar de Boyacá</a></p>
      <div class="grid-3">
        @for (protocol of protocolsQuery.data() ?? []; track protocol.situationType) {
          <article class="card">
            <h2>{{ protocol.title }}</h2>
            <p>{{ protocol.description }}</p>
            <p>{{ protocol.route }}</p>
          </article>
        }
      </div>
    </div>
  `,
})
export class CoexistencePage {
  private readonly http = inject(HttpClient);
  readonly protocolsQuery = injectQuery(() => ({
    queryKey: ['public-coexistence-protocols'],
    queryFn: () => lastValueFrom(this.http.get<CoexistenceProtocol[]>('/api/public/coexistence/protocols')),
  }));
}
