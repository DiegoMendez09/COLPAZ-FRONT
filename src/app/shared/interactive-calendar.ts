import { Component, computed, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CalendarEntry } from '../core/models';

interface CalendarDay {
  key: string;
  label: number;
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
        <button type="button" class="btn-secondary" (click)="shiftMonth(-1)" aria-label="Mes anterior">
          <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
        </button>
        <h2>{{ monthLabel() }}</h2>
        <button type="button" class="btn-secondary" (click)="shiftMonth(1)" aria-label="Mes siguiente">
          <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
        </button>
      </div>
      <div class="calendar-weekdays" aria-hidden="true">
        @for (day of weekdays; track day) {
          <span>{{ day }}</span>
        }
      </div>
      <div class="calendar-grid">
        @for (day of days(); track day.key) {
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
            @for (entry of day.entries.slice(0, 2); track entry.id) {
              <span class="calendar-day-event">{{ entry.title }}</span>
            }
            @if (day.entries.length > 2) {
              <span class="calendar-day-more">+{{ day.entries.length - 2 }}</span>
            }
          </button>
        }
      </div>
      </div>
      <div class="calendar-detail">
        <h3>{{ selectedTitle() }}</h3>
        @if (!monthHasEvents() || selectedEntries().length === 0) {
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
  readonly visibleMonth = signal(this.startOfMonth(new Date()));
  readonly selectedKey = signal(this.toKey(new Date()));

  readonly monthLabel = computed(() => {
    const label = this.visibleMonth().toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
    return label.charAt(0).toUpperCase() + label.slice(1);
  });

  readonly days = computed<CalendarDay[]>(() => {
    const month = this.visibleMonth();
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const startOffset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - startOffset);
    const todayKey = this.toKey(new Date());
    const grouped = this.groupEntries();
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const key = this.toKey(date);
      return {
        key,
        label: date.getDate(),
        inMonth: date.getMonth() === month.getMonth(),
        isToday: key === todayKey,
        entries: grouped.get(key) ?? [],
      };
    });
  });

  readonly selectedEntries = computed(() => this.groupEntries().get(this.selectedKey()) ?? []);

  readonly monthHasEvents = computed(() => {
    const month = this.visibleMonth();
    return this.entries().some((entry) => {
      const date = new Date(entry.when);
      return date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth();
    });
  });

  readonly selectedTitle = computed(() => {
    const [year, month, day] = this.selectedKey().split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-CO', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  });

  shiftMonth(delta: number): void {
    const current = this.visibleMonth();
    const next = new Date(current.getFullYear(), current.getMonth() + delta, 1);
    this.visibleMonth.set(next);
    const today = new Date();
    if (today.getFullYear() === next.getFullYear() && today.getMonth() === next.getMonth()) {
      this.selectedKey.set(this.toKey(today));
      return;
    }
    this.selectedKey.set(this.toKey(next));
  }

  selectDay(key: string): void {
    this.selectedKey.set(key);
    this.daySelected.emit(key);
  }

  dayAria(day: CalendarDay): string {
    const count = day.entries.length;
    if (count === 0) {
      return `Día ${day.label}`;
    }
    return `Día ${day.label}, ${count} ${count === 1 ? 'actividad' : 'actividades'}`;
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

  private startOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  private toKey(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }
}
