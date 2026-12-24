import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-cms-page',
  template: `<p>Redirigiendo a noticias...</p>`,
})
export class CmsPage implements OnInit {
  private readonly router = inject(Router);

  ngOnInit(): void {
    void this.router.navigateByUrl('/admin/cms/news');
  }
}
