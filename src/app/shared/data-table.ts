import { Component, input, output } from '@angular/core';

export type StatusTone = 'ok' | 'warn' | 'off' | 'danger';
export type ActionTone = 'edit' | 'toggle' | 'delete' | 'ok';

export interface TableColumn {
  key: string;
  header: string;
  kind?: 'text' | 'status' | 'image';
}

export interface TableStatus {
  label: string;
  tone: StatusTone;
}

export interface TableAction {
  id: string;
  label: string;
  icon: string;
  tone?: ActionTone;
}

export interface TableRow {
  id: string;
  cells: Record<string, string>;
  statuses?: Record<string, TableStatus>;
  imageAlt?: string;
  actions?: TableAction[];
}

export interface TableActionEvent {
  rowId: string;
  actionId: string;
}

@Component({
  selector: 'app-data-table',
  template: `
    <div class="table-wrap admin-table">
      <table>
        <caption>{{ caption() }}</caption>
        <thead>
          <tr>
            @for (column of columns(); track column.key) {
              <th scope="col">{{ column.header }}</th>
            }
            @if (hasActions()) {
              <th scope="col">Acciones</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              @for (column of columns(); track column.key) {
                <td [attr.data-label]="column.header">
                  @if (column.kind === 'image') {
                    <img class="banner-thumb" [src]="row.cells[column.key]" [alt]="row.imageAlt ?? column.header" />
                  } @else if (column.kind === 'status') {
                    <span class="status-pill">
                      <span class="status-dot" [class]="'status-dot tone-' + (row.statuses?.[column.key]?.tone ?? 'off')"></span>
                      {{ row.statuses?.[column.key]?.label ?? row.cells[column.key] }}
                    </span>
                  } @else {
                    {{ row.cells[column.key] }}
                  }
                </td>
              }
              @if (hasActions()) {
                <td class="icon-actions" data-label="Acciones">
                  @for (action of row.actions ?? []; track action.id) {
                    <button
                      type="button"
                      class="icon-btn"
                      [class.edit]="action.tone === 'edit'"
                      [class.toggle]="action.tone === 'toggle'"
                      [class.delete]="action.tone === 'delete'"
                      [class.ok]="action.tone === 'ok'"
                      [attr.aria-label]="action.label"
                      (click)="actionClick.emit({ rowId: row.id, actionId: action.id })"
                    >
                      <i [class]="action.icon" aria-hidden="true"></i>
                    </button>
                  }
                </td>
              }
            </tr>
          } @empty {
            <tr>
              <td [attr.colspan]="columns().length + (hasActions() ? 1 : 0)">{{ emptyText() }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class DataTable {
  readonly caption = input.required<string>();
  readonly columns = input.required<TableColumn[]>();
  readonly rows = input.required<TableRow[]>();
  readonly emptyText = input('No hay registros para mostrar.');
  readonly actionClick = output<TableActionEvent>();

  hasActions(): boolean {
    return this.rows().some((row) => (row.actions?.length ?? 0) > 0);
  }
}
