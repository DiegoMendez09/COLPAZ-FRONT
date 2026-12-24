import { Injectable } from '@angular/core';
import Swal from 'sweetalert2';

@Injectable({ providedIn: 'root' })
export class AlertService {
  async confirm(title: string, text: string, confirmText = 'Confirmar'): Promise<boolean> {
    const result = await Swal.fire({
      title,
      text,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#0b2a5b',
      cancelButtonColor: '#5c6b73',
      reverseButtons: true,
      focusCancel: true,
    });
    return result.isConfirmed;
  }

  async confirmDelete(text: string): Promise<boolean> {
    const result = await Swal.fire({
      title: '¿Eliminar este registro?',
      text,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#9b2c2c',
      cancelButtonColor: '#5c6b73',
      reverseButtons: true,
      focusCancel: true,
    });
    return result.isConfirmed;
  }

  async confirmLogout(): Promise<boolean> {
    return this.confirm('Cerrar sesión', '¿Desea salir de la plataforma?', 'Sí, cerrar sesión');
  }

  async success(text: string): Promise<void> {
    await Swal.fire({
      icon: 'success',
      title: 'Listo',
      text,
      confirmButtonText: 'Aceptar',
      confirmButtonColor: '#0b2a5b',
    });
  }

  async error(text: string): Promise<void> {
    await Swal.fire({
      icon: 'error',
      title: 'No fue posible completar la acción',
      text,
      confirmButtonText: 'Aceptar',
      confirmButtonColor: '#0b2a5b',
    });
  }
}
