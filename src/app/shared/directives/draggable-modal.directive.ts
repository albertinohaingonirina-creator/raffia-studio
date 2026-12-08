import {
  Directive,
  ElementRef,
  HostListener,
  Renderer2,
  inject,
} from '@angular/core';

@Directive({
  selector: '[appDraggableModal]',
})
export class DraggableModalDirective {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly renderer = inject(Renderer2);

  private dragging = false;
  private startX = 0;
  private startY = 0;
  private currentX = 0;
  private currentY = 0;

  @HostListener('pointerdown', ['$event'])
  onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('button, input, select, textarea, a, label')) return;

    const handle = this.el.nativeElement.querySelector('[data-drag-handle]');
    if (handle && !handle.contains(target)) return;

    this.dragging = true;
    this.startX = event.clientX - this.currentX;
    this.startY = event.clientY - this.currentY;
    this.renderer.setStyle(this.el.nativeElement, 'will-change', 'transform');
    if (handle) {
      this.renderer.setStyle(handle, 'cursor', 'grabbing');
    }
  }

  @HostListener('document:pointermove', ['$event'])
  onPointerMove(event: PointerEvent): void {
    if (!this.dragging) return;
    this.currentX = event.clientX - this.startX;
    this.currentY = event.clientY - this.startY;
    this.renderer.setStyle(
      this.el.nativeElement,
      'transform',
      `translate3d(${this.currentX}px, ${this.currentY}px, 0)`
    );
  }

  @HostListener('document:pointerup')
  onPointerUp(): void {
    if (!this.dragging) return;
    this.dragging = false;
    const handle = this.el.nativeElement.querySelector('[data-drag-handle]');
    if (handle) {
      this.renderer.setStyle(handle, 'cursor', 'grab');
    }
  }
}