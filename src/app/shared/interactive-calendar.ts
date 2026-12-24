import { Component, computed, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CalendarEntry } from '../core/models';

type CalendarView = 'month' | 'week' | 'day';

interface CalendarDay {
  key: string;
  label: number;
  weekday: string;
  inMonth: boolean;
  isToday: boolean;
  entries: CalendarEntry[];
}

@Component({
  selector: 'app-interactive-calendar',
  imports: [DatePipe, RouterLink],
  template: `
    <section class="interactive-calendar" [class.split]="detailSide()" [attr.aria-label]="caption()">
      <div class="calendar-main">
        <div class="calendar-toolbar">
          <button type="button" class="btn-secondary" (click)="shift(-1)" [attr.aria-label]="previousLabel()">
            <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
          </button>
          <h2>{{ periodLabel() }}</h2>
          <button type="button" class="btn-secondary" (click)="shift(1)" [attr.aria-label]="nextLabel()">
            <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
          </button>
        </div>
        <div class="calendar-views" role="tablist" aria-label="Vista del calendario">
          <button type="button" class="btn-secondary" role="tab" [class.active]="view() === 'month'" [attr.aria-selected]="view() === 'month'" (click)="setView('month')">Mes</button>
          <button type="button" class="btn-secondary" role="tab" [class.active]="view() === 'week'" [attr.aria-selected]="view() === 'week'" (click)="setView('week')">Semana</button>
          <button type="button" class="btn-secondary" role="tab" [class.active]="view() === 'day'" [attr.aria-selected]="view() === 'day'" (click)="setView('day')">Día</button>
        </div>

        @if (view() === 'month') {
          <div class="calendar-weekdays" aria-hidden="true">
            @for (day of weekdays; track day) {
              <span>{{ day }}</span>
            }
          </div>
          <div class="calendar-grid">
            @for (day of monthDays(); track day.key) {
              <button
                type="button"
                class="calendar-day"
                [class.outside]="!day.inMonth"
                [class.today]="day.isToday"
                [class.selected]="day.key === selectedKey()"
                [class.has-items]="day.entries.length > 0"
                [attr.aria-label]="dayAria(day)"
                [attr.aria-pressed]="day.key === selectedKey()"
                (click)="selectDay(day.key)"
              >
                <span class="calendar-day-number">{{ day.label }}</span>
                <span class="calendar-day-events">
                  @for (entry of day.entries; track entry.id) {
                    <span class="calendar-day-event">{{ entry.title }}</span>
                  }
                </span>
              </button>
            }
          </div>
        }

        @if (view() === 'week') {
          <div class="calendar-week">
            @for (day of weekDays(); track day.key) {
              <section class="calendar-week-col" [class.today]="day.isToday" [class.selected]="day.key === selectedKey()">
                <button type="button" class="calendar-week-head" (click)="selectDay(day.key)">
                  <span>{{ day.weekday }}</span>
                  <strong>{{ day.label }}</strong>
                </button>
                <div class="calendar-week-body">
                  @for (entry of day.entries; track entry.id) {
                    <article class="calendar-chip">
                      <small>{{ entry.when | date: 'shortTime' }}</small>
                      <strong>{{ entry.title }}</strong>
                    </article>
                  } @empty {
                    <p class="calendar-week-empty">{{ emptyText() }}</p>
                  }
                </div>
              </section>
            }
          </div>
        }

        @if (view() === 'day') {
          <div class="calendar-day-view">
            @for (slot of daySlots(); track slot.hour) {
              <div class="calendar-hour">
                <span>{{ slot.label }}</span>
                <div>
                  @for (entry of slot.entries; track entry.id) {
                    <article class="calendar-chip">
                      <small>{{ entry.when | date: 'shortTime' }}</small>
                      <strong>{{ entry.title }}</strong>
                      <p>{{ entry.detail }}</p>
                    </article>
                  }
                </div>
              </div>
            }
          </div>
        }
      </div>
      <div class="calendar-detail">
        <h3>{{ selectedTitle() }}</h3>
        @if (selectedEntries().length === 0) {
          <div class="calendar-empty">
            <p>{{ emptyText() }}</p>
          </div>
        } @else {
          @for (entry of selectedEntries(); track entry.id) {
            <article class="calendar-entry">
              <p class="calendar-entry-time">{{ entry.when | date: 'medium' }}</p>
              <h4>{{ entry.title }}</h4>
              <p>{{ entry.detail }}</p>
              @if (entry.href) {
                <a [routerLink]="entry.href">{{ openLabel() }}</a>
              }
            </article>
          }
        }
      </div>
    </section>
  `,
})
export class InteractiveCalendar {
  readonly entries = input<CalendarEntry[]>([]);
  readonly caption = input('Calendario');
  readonly emptyText = input('Sin eventos');
  readonly openLabel = input('Abrir');
  readonly detailSide = input(false);
  readonly daySelected = output<string>();
  readonly weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  readonly view = signal<CalendarView>('month');
  readonly visibleMonth = signal(this.startOfMonth(new Date()));
  readonly selectedKey = signal(this.toKey(new Date()));

  readonly periodLabel = computed(() => {
    const selected = this.dateFromKey(this.selectedKey());
    if (this.view() === 'day') {
      return this.capitalize(selected.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
    }
    if (this.view() === 'week') {
      const days = this.weekDays();
      const start = this.dateFromKey(days[0].key);
      const end = this.dateFromKey(days[6].key);
      const startLabel = start.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
      const endLabel = end.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
      return `${startLabel} – ${endLabel}`;
    }
    return this.capitalize(this.visibleMonth().toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }));
  });

  readonly monthDays = computed<CalendarDay[]>(() => {
    const month = this.visibleMonth();
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const startOffset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - startOffset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return this.toDay(date, date.getMonth() === month.getMonth());
    });
  });

  readonly weekDays = computed<CalendarDay[]>(() => {
    const selected = this.dateFromKey(this.selectedKey());
    const startOffset = (selected.getDay() + 6) % 7;
    const start = new Date(selected);
    start.setDate(selected.getDate() - startOffset);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return this.toDay(date, true);
    });
  });

  readonly selectedEntries = computed(() => this.sorted(this.groupEntries().get(this.selectedKey()) ?? []));

  readonly daySlots = computed(() => {
    const entries = this.selectedEntries();
    const hours = new Set<number>(Array.from({ length: 12 }, (_, index) => index + 7));
    for (const entry of entries) {
      hours.add(new Date(entry.when).getHours());
    }
    return [...hours].sort((left, right) => left - right).map((hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      entries: entries.filter((entry) => new Date(entry.when).getHours() === hour),
    }));
  });

  readonly selectedTitle = computed(() => {
    const selected = this.dateFromKey(this.selectedKey());
    return this.capitalize(selected.toLocaleDateString('es-CO', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }));
  });

  setView(view: CalendarView): void {
    this.view.set(view);
  }

  shift(delta: number): void {
    if (this.view() === 'month') {
      const current = this.visibleMonth();
      const next = new Date(current.getFullYear(), current.getMonth() + delta, 1);
      this.visibleMonth.set(next);
      const today = new Date();
      if (today.getFullYear() === next.getFullYear() && today.getMonth() === next.getMonth()) {
        this.selectedKey.set(this.toKey(today));
        return;
      }
      this.selectedKey.set(this.toKey(next));
      return;
    }

    const selected = this.dateFromKey(this.selectedKey());
    selected.setDate(selected.getDate() + delta * (this.view() === 'week' ? 7 : 1));
    this.selectedKey.set(this.toKey(selected));
    this.visibleMonth.set(this.startOfMonth(selected));
  }

  selectDay(key: string): void {
    this.selectedKey.set(key);
    this.visibleMonth.set(this.startOfMonth(this.dateFromKey(key)));
    this.daySelected.emit(key);
  }

  previousLabel(): string {
    return this.view() === 'month' ? 'Mes anterior' : this.view() === 'week' ? 'Semana anterior' : 'Día anterior';
  }

  nextLabel(): string {
    return this.view() === 'month' ? 'Mes siguiente' : this.view() === 'week' ? 'Semana siguiente' : 'Día siguiente';
  }

  dayAria(day: CalendarDay): string {
    const count = day.entries.length;
    if (count === 0) {
      return `Día ${day.label}`;
    }
    return `Día ${day.label}, ${count} ${count === 1 ? 'actividad' : 'actividades'}`;
  }

  private toDay(date: Date, inMonth: boolean): CalendarDay {
    const key = this.toKey(date);
    return {
      key,
      label: date.getDate(),
      weekday: this.weekdays[(date.getDay() + 6) % 7],
      inMonth,
      isToday: key === this.toKey(new Date()),
      entries: this.sorted(this.groupEntries().get(key) ?? []),
    };
  }

  private groupEntries(): Map<string, CalendarEntry[]> {
    const grouped = new Map<string, CalendarEntry[]>();
    for (const entry of this.entries()) {
      const key = this.toKey(new Date(entry.when));
      const list = grouped.get(key) ?? [];
      list.push(entry);
      grouped.set(key, list);
    }
    return grouped;
  }

  private sorted(entries: CalendarEntry[]): CalendarEntry[] {
    return [...entries].sort((left, right) => new Date(left.when).getTime() - new Date(right.when).getTime());
  }

  private startOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  private dateFromKey(key: string): Date {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  private toKey(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  private capitalize(value: string): string {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }
}
