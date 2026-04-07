import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { gsap } from 'gsap';
import * as d3 from 'd3';
import * as THREE from 'three';

type SchemaColumn = {
  name: string;
  type: string;
  constraints: string[];
};

type SchemaTable = {
  name: string;
  columns: SchemaColumn[];
};

type SchemaResponse = {
  tables: SchemaTable[];
  views: string[];
  serialized?: string;
};

type QueryResponse = {
  sql: string;
  results: Record<string, unknown>[];
  explanation: string;
  execution_time: number;
  tables_used: string[];
  complexity_level: string;
};

type HistoryItem = {
  id: number;
  user_input: string;
  generated_sql: string;
  explanation: string;
  execution_status: string;
  execution_time_ms: number;
  result_row_count: number;
  created_at: string;
};

type HistoryResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: HistoryItem[];
};

type AnalyticsRow = {
  department_name: string | null;
  academic_year: string | null;
  term_name: string | null;
  total_grade_points: number | null;
};

type AnalyticsResponse = {
  rows: AnalyticsRow[];
};

type Toast = {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
};

const ADDITIONAL_EXAMPLE_QUERIES = [
  'Show all active students in the Data Science department',
  'List students with CGPA above 9 grouped by department',
  'Find average CGPA by department',
  'Show departments with more than 40 active students',
  'List students admitted after 2023 ordered by admission date',
  'Find students currently on leave',
  'Show undergraduate students with hostel allotments',
  'List students who have no hostel allotment',
  'Find students with attendance below 75 percent',
  'Show top 20 students by final grade points',
  'List faculty members by department and designation',
  'Find professors hired before 2018',
  'Show faculty specialization distribution',
  'List faculty teaching more than two sections',
  'Find the average faculty salary by department',
  'Show faculty teaching hybrid sections',
  'List sections taught by each faculty member this semester',
  'Find faculty with no assigned sections',
  'Show department-wise faculty load',
  'List faculty and the courses they teach',
  'Show all core courses with four credits',
  'List elective courses by department',
  'Find courses at level 300 or above',
  'Show courses with prerequisites',
  'Find courses that have no prerequisites',
  'Show the prerequisite chain for Machine Learning',
  'List courses offered in the Winter semester',
  'Find departments offering the most courses',
  'Show average grade points by course',
  'List courses with low average attendance',
  'Show enrollment count by department',
  'Show enrollment count by course and semester',
  'Find courses with enrollment above section capacity',
  'List students enrolled in Database Systems',
  'Show students enrolled in more than three courses',
  'Find sections with fewer than 10 enrollments',
  'Show completed enrollments with grade A',
  'List dropped enrollments by semester',
  'Find waitlisted students by section',
  'Show enrollment trend across semesters',
  'List all exams scheduled in April 2026',
  'Show exam results with marks above 90',
  'Find average exam marks by course',
  'List students who missed an assignment submission',
  'Show assignment scores by student',
  'Find assignments with average score below 60',
  'Show sections with both exams and assignments',
  'List assessments due this month',
  'Find students with improving grades across semesters',
  'Show grade distribution by department',
  'List unpaid fee invoices',
  'Find overdue invoices by department',
  'Show total fees paid by semester',
  'Find students with partial fee payments',
  'List payment failures by method',
  'Show average scholarship amount by department',
  'Find top fee-paying students',
  'Show hostel fee revenue by semester',
  'List invoices with penalty charges',
  'Show outstanding balance by student',
  'List hostels by occupancy',
  'Find rooms with available capacity',
  'Show students staying in mixed hostels',
  'List active hostel allotments',
  'Find hostel allotments ending this semester',
  'Show hostel occupancy by floor',
  'List students sharing the same room',
  'Find hostels with more than 80 percent occupancy',
  'Show room type distribution',
  'List hostel residents by department',
  'Show department summary with students faculty and courses',
  'Show student transcript for a roll number',
  'List faculty load view for Winter semester',
  'Find departments with average CGPA above 8',
  'Show department-wise course credit totals',
  'Compare student count and faculty count by department',
  'Show departments with the highest fee collection',
  'Find departments with low attendance risk',
  'Show department performance dashboard metrics',
  'List departments ranked by average grade points',
  'Show students and their department names',
  'Find students without any completed enrollment',
  'List faculty and students from the same department',
  'Show courses that share the same faculty',
  'Find students who took both Database Systems and Machine Learning',
  'List students who did not take Cloud Computing',
  'Show faculty who teach courses outside their home department',
  'Find courses with no enrollments',
  'List sections without exams',
  'Show students with both hostel and fee payment records',
  'Show revenue rollup by department and semester',
  'Show cube analysis of average grades by department faculty and semester',
  'Show grouping sets for department and course enrollments',
  'Find monthly payment totals',
  'Show attendance percentiles by department',
  'Rank students within each department by CGPA',
  'Show dense rank of courses by average grade',
  'Assign row numbers to faculty ordered by hire date',
  'Find duplicate-like student names across departments',
  'Show recursive prerequisite paths for all courses'
] as const;

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements AfterViewInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly apiBaseUrl =
    (globalThis as { __env?: { API_BASE_URL?: string } }).__env?.API_BASE_URL ??
    '/api';

  @ViewChild('particleCanvas') particleCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('barChart') barChart?: ElementRef<SVGSVGElement>;
  @ViewChild('areaChart') areaChart?: ElementRef<SVGSVGElement>;
  @ViewChild('donutChart') donutChart?: ElementRef<SVGSVGElement>;
  @ViewChild('heatmapChart') heatmapChart?: ElementRef<SVGSVGElement>;
  @ViewChild('sqlEditor') sqlEditor?: ElementRef<HTMLDivElement>;

  readonly exampleQueries = [
    'Show top 10 students by GPA',
    'Count students by department',
    'List students enrolled in Database Systems this semester',
    'Show faculty teaching load this semester',
    'Find prerequisite chain for Machine Learning',
    'Which students have overdue invoices?',
    ...ADDITIONAL_EXAMPLE_QUERIES
  ];

  naturalLanguage = this.exampleQueries[0];
  schema: SchemaResponse = { tables: [], views: [] };
  queryResult: QueryResponse | null = null;
  history: HistoryItem[] = [];
  analyticsRows: AnalyticsRow[] = [];
  isLoading = false;
  launched = false;
  transitioning = false;
  sidebarCollapsed = false;
  activeTab: 'query' | 'history' | 'analytics' | 'schema' | 'settings' = 'query';
  theme: 'dark' | 'light' = (localStorage.getItem('querymind-theme') as 'dark' | 'light') || 'dark';
  errorMessage = '';
  streamTokens: string[] = [];
  toasts: Toast[] = [];
  copied = false;
  universeMode = false;
  overlayStage = 0;
  schemaSearch = '';
  selectedRow: Record<string, unknown> | null = null;
  historyFilter: 'all' | 'success' | 'failed' = 'all';

  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private particleFrame = 0;
  private particles?: THREE.Points;
  private lines?: THREE.LineSegments;
  private mouse = { x: 0, y: 0 };
  private konamiBuffer: string[] = [];
  private editor: import('monaco-editor/esm/vs/editor/editor.api.js').editor.IStandaloneCodeEditor | null = null;
  private toastId = 0;

  constructor() {
    document.documentElement.dataset['theme'] = this.theme;
    this.loadSchema();
    this.loadHistory();
    this.loadAnalytics();
  }

  ngAfterViewInit(): void {
    this.initParticles();
    this.animateHero();
    this.renderCharts();
    void this.initMonaco();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.particleFrame);
    this.renderer?.dispose();
    this.editor?.dispose();
  }

  get filteredSchema(): SchemaTable[] {
    const query = this.schemaSearch.trim().toLowerCase();
    if (!query) {
      return this.schema.tables;
    }
    return this.schema.tables
      .map((table) => ({
        ...table,
        columns: table.columns.filter((column) =>
          `${table.name}.${column.name}.${column.type}`.toLowerCase().includes(query)
        )
      }))
      .filter((table) => table.name.toLowerCase().includes(query) || table.columns.length > 0);
  }

  get filteredHistory(): HistoryItem[] {
    if (this.historyFilter === 'all') {
      return this.history;
    }
    return this.history.filter((item) => item.execution_status.toLowerCase() === this.historyFilter);
  }

  get displayedColumns(): string[] {
    return this.queryResult?.results.length ? Object.keys(this.queryResult.results[0]) : [];
  }

  launchApp(): void {
    if (this.launched || this.transitioning) {
      return;
    }
    this.transitioning = true;
    this.cdr.detectChanges();
    const revealApp = () => {
      this.launched = true;
      this.cdr.detectChanges();
      setTimeout(() => {
        this.renderCharts();
        void this.initMonaco();
        gsap.fromTo('.app-shell', { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42, ease: 'power3.out' });
      });
    };
    const timeline = gsap.timeline({
      onComplete: () => {
        this.transitioning = false;
        setTimeout(() => {
          this.renderCharts();
          void this.initMonaco();
        });
      }
    });
    timeline
      .to('.hero-content', { y: -52, opacity: 0, duration: 0.45, ease: 'power3.inOut' })
      .to('.particle-canvas', { scale: 1.8, opacity: 0, duration: 0.55, ease: 'power3.inOut' }, '<')
      .fromTo('.launch-wipe', { yPercent: 100 }, { yPercent: 0, duration: 0.55, ease: 'power4.inOut', immediateRender: true }, '<')
      .call(revealApp)
      .to('.launch-wipe', { yPercent: -100, duration: 0.35, ease: 'power2.inOut' });
    setTimeout(() => {
      if (!this.launched) {
        revealApp();
      }
      this.transitioning = false;
      this.cdr.detectChanges();
      gsap.set('.launch-wipe', { yPercent: -100 });
    }, 1200);
  }

  returnToLanding(): void {
    this.launched = false;
    this.transitioning = false;
    this.activeTab = 'query';
    this.cdr.detectChanges();
    setTimeout(() => {
      gsap.set('.hero-content', { y: 0, opacity: 1 });
      gsap.set('.particle-canvas', { scale: 1, opacity: 1 });
      gsap.set('.launch-wipe', { yPercent: 100 });
      this.animateHero();
    });
  }

  setTab(tab: typeof this.activeTab): void {
    this.activeTab = tab;
    gsap.fromTo('.route-panel', { x: 26, opacity: 0 }, { x: 0, opacity: 1, duration: 0.3, ease: 'power2.out' });
    setTimeout(() => {
      this.renderCharts();
      void this.initMonaco();
    });
  }

  loadSchema(): void {
    this.http.get<SchemaResponse>(`${this.apiBaseUrl}/schema`).subscribe({
      next: (response) => {
        this.schema = response;
      },
      error: () => {
        this.errorMessage = 'Failed to load schema metadata.';
      }
    });
  }

  loadHistory(): void {
    this.http.get<HistoryResponse>(`${this.apiBaseUrl}/history`).subscribe({
      next: (response) => {
        this.history = response.results;
      }
    });
  }

  loadAnalytics(): void {
    this.http.get<AnalyticsResponse>(`${this.apiBaseUrl}/analytics/rollup`).subscribe({
      next: (response) => {
        this.analyticsRows = response.rows.filter((row) => row.department_name !== null);
        setTimeout(() => this.renderCharts());
      }
    });
  }

  submitQuery(): void {
    if (this.naturalLanguage.trim().toUpperCase() === 'SELECT * FROM UNIVERSE') {
      this.triggerUniverse();
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.streamTokens = [];
    this.overlayStage = 1;
    this.selectedRow = null;
    this.startSse();

    gsap.timeline()
      .fromTo('.thinking-overlay', { y: -32, opacity: 0 }, { y: 0, opacity: 1, duration: 0.25 })
      .to({}, { duration: 0.35, onComplete: () => { this.overlayStage = 2; } })
      .to({}, { duration: 0.35, onComplete: () => { this.overlayStage = 3; } });

    this.http
      .post<QueryResponse>(`${this.apiBaseUrl}/query`, {
        natural_language: this.naturalLanguage
      })
      .subscribe({
        next: (response) => {
          this.queryResult = response;
          this.isLoading = false;
          this.overlayStage = 4;
          this.loadHistory();
          this.showToast('success', `Returned ${response.results.length} rows`);
          setTimeout(() => {
            void this.initMonaco().then(() => this.updateEditor(response.sql));
          });
          setTimeout(() => gsap.to('.thinking-overlay', { y: -32, opacity: 0, duration: 0.22 }), 250);
          setTimeout(() => gsap.fromTo('.result-row', { y: 12, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.03 }), 0);
        },
        error: () => {
          this.errorMessage = 'Query execution failed.';
          this.isLoading = false;
          this.overlayStage = 0;
          this.showToast('error', 'Query execution failed');
        }
      });
  }

  runEtl(): void {
    this.http.post(`${this.apiBaseUrl}/admin/etl/run`, {}).subscribe({
      next: () => {
        this.showToast('success', 'ETL completed');
        this.loadAnalytics();
      },
      error: () => this.showToast('error', 'ETL failed')
    });
  }

  useExample(query: string): void {
    this.naturalLanguage = '';
    const chars = query.split('');
    chars.forEach((char, index) => {
      setTimeout(() => {
        this.naturalLanguage += char;
      }, index * 14);
    });
  }

  fillTableQuery(tableName: string): void {
    this.useExample(`Show me all records from ${tableName}`);
    this.setTab('query');
  }

  copySql(): void {
    if (!this.queryResult?.sql) {
      return;
    }
    void navigator.clipboard.writeText(this.queryResult.sql);
    this.copied = true;
    this.showToast('success', 'SQL copied');
    setTimeout(() => (this.copied = false), 1600);
  }

  selectRow(row: Record<string, unknown>): void {
    this.selectedRow = row;
  }

  copyRow(): void {
    if (!this.selectedRow) {
      return;
    }
    void navigator.clipboard.writeText(JSON.stringify(this.selectedRow, null, 2));
    this.showToast('success', 'Row copied as JSON');
  }

  queryRelated(): void {
    const row = this.selectedRow;
    if (!row) {
      return;
    }
    const key = Object.keys(row).find((item) => item.endsWith('_id')) ?? Object.keys(row)[0];
    this.useExample(`Show me related records for ${key} ${String(row[key])}`);
  }

  toggleTheme(): void {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset['theme'] = this.theme;
    localStorage.setItem('querymind-theme', this.theme);
  }

  @HostListener('document:keydown', ['$event'])
  handleKeydown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && key === 'enter') {
      event.preventDefault();
      this.submitQuery();
    }
    if ((event.metaKey || event.ctrlKey) && key === 'k') {
      event.preventDefault();
      document.getElementById('query-input')?.focus();
    }
    if (key === 'escape') {
      this.queryResult = null;
      this.selectedRow = null;
    }
    this.trackKonami(event.key);
  }

  @HostListener('window:resize')
  handleResize(): void {
    this.resizeParticles();
    this.renderCharts();
  }

  @HostListener('document:mousemove', ['$event'])
  handleMouseMove(event: MouseEvent): void {
    this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    document.documentElement.style.setProperty('--cursor-x', `${event.clientX}px`);
    document.documentElement.style.setProperty('--cursor-y', `${event.clientY}px`);
  }

  private animateHero(): void {
    gsap.fromTo('.hero-word', { y: 38, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.11, duration: 0.72, ease: 'power3.out' });
    gsap.fromTo('.hero-subtitle, .hero-actions, .tech-strip', { y: 20, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.08, delay: 0.35 });
  }

  private initParticles(): void {
    const canvas = this.particleCanvas?.nativeElement;
    if (!canvas) {
      return;
    }
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.z = 84;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.resizeParticles();

    const count = 2000;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 160;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 120;
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMaterial = new THREE.PointsMaterial({
      color: 0x8b5cf6,
      size: 0.38,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending
    });
    this.particles = new THREE.Points(particleGeometry, particleMaterial);
    this.scene.add(this.particles);

    const linePositions = new Float32Array(420 * 6);
    for (let i = 0; i < 420; i += 1) {
      const a = Math.floor(Math.random() * count);
      const b = Math.floor(Math.random() * count);
      linePositions.set(positions.slice(a * 3, a * 3 + 3), i * 6);
      linePositions.set(positions.slice(b * 3, b * 3 + 3), i * 6 + 3);
    }
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    this.lines = new THREE.LineSegments(
      lineGeometry,
      new THREE.LineBasicMaterial({ color: 0x6366f1, transparent: true, opacity: 0.12 })
    );
    this.scene.add(this.lines);
    this.renderParticles();
  }

  private renderParticles(): void {
    if (document.hidden || !this.renderer || !this.scene || !this.camera) {
      this.particleFrame = requestAnimationFrame(() => this.renderParticles());
      return;
    }
    if (this.particles) {
      this.particles.rotation.y += 0.0018 + this.mouse.x * 0.0008;
      this.particles.rotation.x += 0.0008 + this.mouse.y * 0.0006;
    }
    if (this.lines) {
      this.lines.rotation.copy(this.particles?.rotation ?? new THREE.Euler());
    }
    this.renderer.render(this.scene, this.camera);
    this.particleFrame = requestAnimationFrame(() => this.renderParticles());
  }

  private resizeParticles(): void {
    if (!this.renderer || !this.camera) {
      return;
    }
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  private async initMonaco(): Promise<void> {
    if (!this.sqlEditor?.nativeElement || this.editor) {
      return;
    }
    const monaco = await import('monaco-editor/esm/vs/editor/editor.api.js');
    monaco.editor.defineTheme('querymind', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'keyword.sql', foreground: '4ade80' },
        { token: 'string.sql', foreground: 'a78bfa' }
      ],
      colors: {
        'editor.background': '#08080d',
        'editorLineNumber.foreground': '#475569'
      }
    });
    this.editor = monaco.editor.create(this.sqlEditor.nativeElement, {
      value: this.queryResult?.sql ?? '-- Submit a query to inspect generated SQL',
      language: 'sql',
      theme: 'querymind',
      readOnly: true,
      minimap: { enabled: false },
      fontFamily: 'JetBrains Mono, monospace',
      fontSize: 13,
      lineNumbers: 'on',
      automaticLayout: true,
      scrollBeyondLastLine: false
    });
  }

  private updateEditor(sql: string): void {
    this.editor?.setValue(sql);
  }

  private renderCharts(): void {
    this.renderBarChart();
    this.renderAreaChart();
    this.renderDonutChart();
    this.renderHeatmap();
  }

  private renderBarChart(): void {
    const host = this.barChart?.nativeElement;
    if (!host) {
      return;
    }
    const data = this.analyticsRows.slice(0, 8).map((row) => ({
      label: row.department_name ?? 'Total',
      value: Number(row.total_grade_points ?? 0)
    }));
    d3.select(host).selectAll('*').remove();
    const width = 560;
    const height = 300;
    const margin = { top: 16, right: 22, bottom: 26, left: 150 };
    const svg = d3.select(host).attr('viewBox', `0 0 ${width} ${height}`);
    const x = d3.scaleLinear().domain([0, d3.max(data, (d) => d.value) || 1]).range([0, width - margin.left - margin.right]);
    const y = d3.scaleBand().domain(data.map((d) => d.label)).range([margin.top, height - margin.bottom]).padding(0.22);
    const gradient = svg.append('defs').append('linearGradient').attr('id', 'barGradient');
    gradient.append('stop').attr('offset', '0%').attr('stop-color', '#312e81');
    gradient.append('stop').attr('offset', '55%').attr('stop-color', '#6366f1');
    gradient.append('stop').attr('offset', '100%').attr('stop-color', '#a78bfa');
    svg.append('g')
      .selectAll('text')
      .data(data)
      .join('text')
      .attr('x', 12)
      .attr('y', (d) => (y(d.label) ?? 0) + y.bandwidth() / 2 + 4)
      .attr('fill', 'var(--text-secondary)')
      .attr('font-size', 12)
      .text((d) => d.label);
    svg.append('g')
      .attr('transform', `translate(${margin.left},0)`)
      .selectAll('rect')
      .data(data)
      .join('rect')
      .attr('x', 0)
      .attr('y', (d) => y(d.label) ?? 0)
      .attr('height', y.bandwidth())
      .attr('rx', 8)
      .attr('fill', 'url(#barGradient)')
      .attr('width', 0)
      .transition()
      .duration(760)
      .attr('width', (d) => x(d.value));
  }

  private renderAreaChart(): void {
    const host = this.areaChart?.nativeElement;
    if (!host) {
      return;
    }
    const data = [6.8, 7.1, 7.3, 7.7, 8.0, 8.2].map((value, index) => ({ index, value }));
    d3.select(host).selectAll('*').remove();
    const width = 560;
    const height = 260;
    const x = d3.scaleLinear().domain([0, data.length - 1]).range([30, width - 24]);
    const y = d3.scaleLinear().domain([6, 9]).range([height - 30, 18]);
    const svg = d3.select(host).attr('viewBox', `0 0 ${width} ${height}`);
    const area = d3.area<(typeof data)[number]>().x((d) => x(d.index)).y0(height - 30).y1((d) => y(d.value)).curve(d3.curveCatmullRom);
    const line = d3.line<(typeof data)[number]>().x((d) => x(d.index)).y((d) => y(d.value)).curve(d3.curveCatmullRom);
    svg.append('path').datum(data).attr('d', area).attr('fill', '#6366f1').attr('opacity', 0.18);
    const path = svg.append('path').datum(data).attr('d', line).attr('fill', 'none').attr('stroke', '#a78bfa').attr('stroke-width', 3);
    const length = (path.node() as SVGPathElement).getTotalLength();
    path.attr('stroke-dasharray', length).attr('stroke-dashoffset', length).transition().duration(900).attr('stroke-dashoffset', 0);
    svg.selectAll('circle').data(data).join('circle').attr('cx', (d) => x(d.index)).attr('cy', (d) => y(d.value)).attr('r', 0).attr('fill', '#4ade80').transition().delay(650).duration(300).attr('r', 4);
  }

  private renderDonutChart(): void {
    const host = this.donutChart?.nativeElement;
    if (!host) {
      return;
    }
    const data = [
      { label: 'A', value: 28 },
      { label: 'B', value: 44 },
      { label: 'C', value: 20 },
      { label: 'D/F', value: 8 }
    ];
    d3.select(host).selectAll('*').remove();
    const width = 280;
    const height = 260;
    const radius = 92;
    const svg = d3.select(host).attr('viewBox', `0 0 ${width} ${height}`).append('g').attr('transform', `translate(${width / 2},${height / 2})`);
    const pie = d3.pie<(typeof data)[number]>().value((d) => d.value).sort(null);
    const arc = d3.arc<d3.PieArcDatum<(typeof data)[number]>>().innerRadius(58).outerRadius(radius);
    svg.selectAll('path').data(pie(data)).join('path').attr('fill', (_d, i) => ['#6366f1', '#a78bfa', '#10b981', '#ef4444'][i]).transition().delay((_d, i) => i * 120).attrTween('d', (d) => {
      const interp = d3.interpolate({ ...d, endAngle: d.startAngle }, d);
      return (t) => arc(interp(t)) ?? '';
    });
    svg.append('text').attr('text-anchor', 'middle').attr('fill', 'var(--text-primary)').attr('font-size', 24).attr('font-weight', 800).text('100%');
    svg.append('text').attr('text-anchor', 'middle').attr('y', 24).attr('fill', 'var(--text-secondary)').attr('font-size', 11).text('grades');
  }

  private renderHeatmap(): void {
    const host = this.heatmapChart?.nativeElement;
    if (!host) {
      return;
    }
    const data = Array.from({ length: 30 }, (_, index) => ({ index, value: Math.floor(Math.random() * 12) }));
    d3.select(host).selectAll('*').remove();
    const svg = d3.select(host).attr('viewBox', '0 0 560 120');
    const color = d3.scaleLinear<string>().domain([0, 12]).range(['#111827', '#6366f1']);
    svg.selectAll('rect').data(data).join('rect')
      .attr('x', (d) => 18 + (d.index % 15) * 34)
      .attr('y', (d) => 20 + Math.floor(d.index / 15) * 34)
      .attr('width', 24)
      .attr('height', 24)
      .attr('rx', 6)
      .attr('fill', (d) => color(d.value))
      .attr('opacity', 0)
      .transition()
      .delay((d) => d.index * 24)
      .attr('opacity', 1);
  }

  private startSse(): void {
    const source = new EventSource(`${this.apiBaseUrl}/query/stream?natural_language=${encodeURIComponent(this.naturalLanguage)}`);
    source.onmessage = (event: MessageEvent<string>) => {
      const payload = JSON.parse(event.data) as { token: string; stage: string };
      this.streamTokens = [...this.streamTokens.slice(-4), payload.token];
      if (payload.stage === 'complete') {
        source.close();
      }
    };
    source.onerror = () => source.close();
  }

  private showToast(type: Toast['type'], message: string): void {
    const toast = { id: ++this.toastId, type, message };
    this.toasts = [...this.toasts, toast];
    setTimeout(() => {
      this.toasts = this.toasts.filter((item) => item.id !== toast.id);
    }, 4000);
  }

  private triggerUniverse(): void {
    this.universeMode = true;
    this.queryResult = {
      sql: 'SELECT * FROM universe;',
      results: [],
      explanation: 'Error: Universe too large. Try a subquery.',
      execution_time: 42,
      tables_used: ['universe'],
      complexity_level: 'cosmic'
    };
    setTimeout(() => {
      void this.initMonaco().then(() => this.updateEditor(this.queryResult?.sql ?? ''));
    });
    this.showToast('info', 'Universe too large. Try a subquery.');
    gsap.fromTo('.results-grid', { scale: 1 }, { scale: 1.05, yoyo: true, repeat: 3, duration: 0.08 });
    setTimeout(() => (this.universeMode = false), 1800);
  }

  private trackKonami(key: string): void {
    const expected = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    this.konamiBuffer = [...this.konamiBuffer, key].slice(-expected.length);
    if (this.konamiBuffer.join('|').toLowerCase() === expected.join('|').toLowerCase()) {
      document.body.classList.add('matrix-rain');
      this.showToast('info', 'SQL matrix mode enabled');
      setTimeout(() => document.body.classList.remove('matrix-rain'), 3000);
    }
  }
}
