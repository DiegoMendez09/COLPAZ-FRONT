import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { FeeItem } from '../core/models';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-treasury-page',
  imports: [DataTable],
  template: `
    <header class="admin-page-head">
      <h1>Tesorería</h1>
      <p>Pensiones y pagos básicos de los estudiantes.</p>
    </header>
    <section class="admin-board">
      <div class="admin-toolbar">
        <p class="muted">Marque un cobro como pagado cuando el recaudo quede confirmado.</p>
        <label class="admin-search">
          <span class="sr-only">Buscar cobros</span>
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input [value]="query()" (input)="setQuery($event)" placeholder="Buscar" />
        </label>
      </div>
      @if (message()) {
        <p class="success">{{ message() }}</p>
      }
      @if (feesQuery.isPending()) {
        <p>Cargando cobros...</p>
      } @else if (feesQuery.isError()) {
        <p class="alert">No fue posible cargar la tesorería.</p>
      } @else {
        <app-data-table
          caption="Cobros registrados"
          [columns]="columns"
          [rows]="rows()"
          emptyText="No hay cobros registrados."
          (actionClick)="onAction($event)"
        />
      }
    </section>
  `,
})
export class TreasuryPage {
  private readonly http = inject(HttpClient);
  private readonly queryClient = inject(QueryClient);
  readonly query = signal('');
  readonly message = signal('');
  readonly columns: TableColumn[] = [
    { key: 'student', header: 'Estudiante' },
    { key: 'concept', header: 'Concepto' },
    { key: 'amount', header: 'Valor' },
    { key: 'status', header: 'Estado', kind: 'status' },
    { key: 'due', header: 'Vence' },
  ];
  readonly feesQuery = injectQuery(() => ({
    queryKey: ['admin-fees'],
    queryFn: () => lastValueFrom(this.http.get<FeeItem[]>('/api/admin/treasury/fees')),
  }));
  readonly payMutation = injectMutation(() => ({
    mutationFn: (id: string) => lastValueFrom(this.http.post<FeeItem>(`/api/admin/treasury/fees/${id}/pay`, {})),
    onSuccess: async () => {
      this.message.set('El cobro quedó marcado como pagado.');
      await this.queryClient.invalidateQueries({ queryKey: ['admin-fees'] });
    },
  }));
  readonly rows = computed<TableRow[]>(() => {
    const value = this.query().trim().toLowerCase();
    return (this.feesQuery.data() ?? [])
      .filter((fee) => !value || `${fee.studentName} ${fee.concept} ${fee.status}`.toLowerCase().includes(value))
      .map((fee) => {
        const paid = fee.status === 'Paid';
        return {
          id: fee.id,
          cells: {
            student: fee.studentName,
            concept: fee.concept,
            amount: new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(fee.amount),
            status: paid ? 'Pagado' : 'Pendiente',
            due: fee.dueDate,
          },
          statuses: {
            status: { label: paid ? 'Pagado' : 'Pendiente', tone: paid ? 'ok' : 'warn' },
          },
          actions: paid
            ? []
            : [{ id: 'pay', label: 'Marcar pagado', icon: 'fa-solid fa-check', tone: 'ok' as const }],
        };
      });
  });

  setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  onAction(event: TableActionEvent): void {
    if (event.actionId === 'pay') {
      this.payMutation.mutate(event.rowId);
    }
  }
}
