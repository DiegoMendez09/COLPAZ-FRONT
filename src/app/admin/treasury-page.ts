import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import { CampusScopeStore } from '../core/campus-scope.store';
import { TreasurySummary } from '../core/models';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-treasury-page',
  imports: [ReactiveFormsModule, DataTable, AppModal],
  template: `
    <header class="admin-page-head">
      <h1>Tesorería</h1>
      <p>La institución es pública y no cobra matrícula. Aquí se registran presupuestos y su destinación a servicios.</p>
    </header>
    @if (summaryQuery.data(); as summary) {
      <section class="grid-3">
        <article class="card">
          <h2>{{ summary.scopeName }}</h2>
          <p>Disponible: {{ money(summary.available) }}</p>
        </article>
        <article class="card">
          <h2>Ingresos</h2>
          <p>{{ money(summary.received) }}</p>
        </article>
        <article class="card">
          <h2>Gastos</h2>
          <p>{{ money(summary.spent) }}</p>
        </article>
      </section>
    }
    <section class="admin-board" style="margin-top: 1.2rem;">
      <div class="admin-toolbar">
        <button type="button" class="btn-add" (click)="openFund()">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
          Registrar ingreso
        </button>
        <button type="button" class="btn-add" (click)="openExpense()">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
          Destinar a un servicio
        </button>
      </div>
      <app-data-table caption="Ingresos de presupuesto" [columns]="fundColumns" [rows]="fundRows()" emptyText="No hay ingresos registrados." />
    </section>
    <section class="admin-board" style="margin-top: 1.2rem;">
      <app-data-table caption="Gastos por servicio" [columns]="expenseColumns" [rows]="expenseRows()" emptyText="No hay gastos registrados." />
    </section>
    <app-modal [open]="fundOpen()" title="Registrar ingreso" (closed)="fundOpen.set(false)">
      <form class="form-grid" [formGroup]="fundForm" (ngSubmit)="saveFund()">
        <label>Fuente <input formControlName="source" /></label>
        <label>Concepto <input formControlName="concept" /></label>
        <label>Valor <input type="number" formControlName="amount" /></label>
        <label>Fecha <input type="date" formControlName="receivedOn" /></label>
        <div class="toolbar-actions">
          <button type="submit" [disabled]="fundForm.invalid">Guardar ingreso</button>
          <button type="button" class="btn-secondary" (click)="fundOpen.set(false)">Cancelar</button>
        </div>
      </form>
    </app-modal>
    <app-modal [open]="expenseOpen()" title="Destinar a un servicio" (closed)="expenseOpen.set(false)">
      <form class="form-grid" [formGroup]="expenseForm" (ngSubmit)="saveExpense()">
        <label>Destino <input formControlName="destination" /></label>
        <label>Concepto <input formControlName="concept" /></label>
        <label>Valor <input type="number" formControlName="amount" /></label>
        <label>Fecha <input type="date" formControlName="spentOn" /></label>
        <div class="toolbar-actions">
          <button type="submit" [disabled]="expenseForm.invalid">Guardar gasto</button>
          <button type="button" class="btn-secondary" (click)="expenseOpen.set(false)">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class TreasuryPage {
  private readonly http = inject(HttpClient);
  private readonly queryClient = inject(QueryClient);
  private readonly auth = inject(AuthService);
  private readonly scope = inject(CampusScopeStore);
  private readonly alerts = inject(AlertService);
  readonly fundOpen = signal(false);
  readonly expenseOpen = signal(false);
  readonly fundColumns: TableColumn[] = [
    { key: 'campus', header: 'Alcance' },
    { key: 'source', header: 'Fuente' },
    { key: 'concept', header: 'Concepto' },
    { key: 'amount', header: 'Valor' },
    { key: 'date', header: 'Fecha' },
  ];
  readonly expenseColumns: TableColumn[] = [
    { key: 'campus', header: 'Alcance' },
    { key: 'destination', header: 'Destino' },
    { key: 'concept', header: 'Concepto' },
    { key: 'amount', header: 'Valor' },
    { key: 'date', header: 'Fecha' },
  ];
  readonly fundForm = new FormGroup({
    source: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    concept: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    amount: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    receivedOn: new FormControl(new Date().toISOString().slice(0, 10), { nonNullable: true, validators: [Validators.required] }),
  });
  readonly expenseForm = new FormGroup({
    destination: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    concept: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    amount: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    spentOn: new FormControl(new Date().toISOString().slice(0, 10), { nonNullable: true, validators: [Validators.required] }),
  });
  readonly summaryQuery = injectQuery(() => ({
    queryKey: ['admin-treasury', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<TreasurySummary>(this.summaryUrl())),
  }));
  readonly fundMutation = injectMutation(() => ({
    mutationFn: () => lastValueFrom(this.http.post('/api/admin/treasury/funds', {
      campusId: this.writeCampusId(),
      ...this.fundForm.getRawValue(),
    })),
    onSuccess: async () => {
      this.fundOpen.set(false);
      this.fundForm.patchValue({ source: '', concept: '', amount: 0 });
      await this.queryClient.invalidateQueries({ queryKey: ['admin-treasury'] });
      await this.alerts.success('El ingreso quedó registrado.');
    },
    onError: async () => this.alerts.error('No fue posible registrar el ingreso.'),
  }));
  readonly expenseMutation = injectMutation(() => ({
    mutationFn: () => lastValueFrom(this.http.post('/api/admin/treasury/expenses', {
      campusId: this.writeCampusId(),
      fundId: null,
      ...this.expenseForm.getRawValue(),
    })),
    onSuccess: async () => {
      this.expenseOpen.set(false);
      this.expenseForm.patchValue({ destination: '', concept: '', amount: 0 });
      await this.queryClient.invalidateQueries({ queryKey: ['admin-treasury'] });
      await this.alerts.success('El gasto quedó registrado.');
    },
    onError: async () => this.alerts.error('No fue posible registrar el gasto.'),
  }));
  readonly fundRows = computed<TableRow[]>(() =>
    (this.summaryQuery.data()?.funds ?? []).map((fund) => ({
      id: fund.id,
      cells: {
        campus: fund.campusName,
        source: fund.source,
        concept: fund.concept,
        amount: this.money(fund.amount),
        date: fund.receivedOn,
      },
    })),
  );
  readonly expenseRows = computed<TableRow[]>(() =>
    (this.summaryQuery.data()?.expenses ?? []).map((expense) => ({
      id: expense.id,
      cells: {
        campus: expense.campusName,
        destination: expense.destination,
        concept: expense.concept,
        amount: this.money(expense.amount),
        date: expense.spentOn,
      },
    })),
  );

  money(value: number): string {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
  }

  openFund(): void {
    this.fundOpen.set(true);
  }

  openExpense(): void {
    this.expenseOpen.set(true);
  }

  saveFund(): void {
    this.fundMutation.mutate();
  }

  saveExpense(): void {
    this.expenseMutation.mutate();
  }

  private summaryUrl(): string {
    if (this.scope.canSeeAll() && this.scope.selectedCampusId() === 'general') {
      return '/api/admin/treasury/summary?general=true';
    }
    const campusId = this.scope.queryCampusId();
    return campusId ? `/api/admin/treasury/summary?campusId=${campusId}` : '/api/admin/treasury/summary';
  }

  private writeCampusId(): string | null {
    if (this.scope.canSeeAll() && (this.scope.selectedCampusId() === 'all' || this.scope.selectedCampusId() === 'general')) {
      return null;
    }
    return this.scope.queryCampusId() ?? this.auth.currentUser()?.campusId ?? null;
  }
}
