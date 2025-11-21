const architectureStages = [
  {
    title: "1. Acquisition & Quality Control",
    content:
      "Accept PNG, HEIC, or raw sketches via responsive upload. Apply gamma correction, Lab color normalization, and bilateral denoising to stabilize tonal range prior to inference.",
  },
  {
    title: "2. Semantic Conditioning",
    content:
      "Combine CLIP ViT-L/14 embeddings, DensePose or SAM structure masks, and ControlNet depth maps to encode layout intent. Cache conditioning vectors with the asset for reproducible runs.",
  },
  {
    title: "3. Diffusion Inference",
    content:
      "Use a fine-tuned SDXL or Stable Diffusion 3 img2img checkpoint with LoRA adapters for materials. Keep CFG between 5–7 and strength below 0.35 to respect the original sketch geometry.",
  },
  {
    title: "4. Physically Inspired Relighting",
    content:
      "Feed diffusion output into Mitsuba 3 or nvdiffrast to resolve soft shadows, bounced fill, and environment reflections. Estimate HDRI lighting from the sketch to keep illumination natural.",
  },
  {
    title: "5. Delivery & Review",
    content:
      "Persist renders in S3/R2 with signed URLs and stream progressive previews through WebSockets or Next.js server actions for collaborative art direction.",
  },
];

const tooling = [
  {
    name: "Inference Runtime",
    items: [
      "Modal or Replicate for managed GPU scheduling",
      "TensorRT / ONNX Runtime acceleration (fp16) for diffusion samplers",
      "Diffusers with ControlNet + LoRA orchestration for scene conditioning",
    ],
  },
  {
    name: "Observability",
    items: [
      "Prometheus counters for queue depth, GPU utilization, and seed replay success",
      "OpenTelemetry traces capturing prompt metadata and render latency",
      "Weights & Biases artifact tracking for checkpoints, LoRA weights, QA metrics",
    ],
  },
  {
    name: "Product Experience",
    items: [
      "Drag-and-drop upload with histogram preview and auto-orientation",
      "Real-time render viewer with `<canvas>` AO heat-map toggles",
      "Annotation workflow for art directors to mark lighting corrections",
    ],
  },
];

const shadingGuidelines = [
  {
    title: "Respect the Light Budget",
    description:
      "Estimate key-light direction from dominant edge gradients. Clamp highlights below 90% of histogram range and add bounced fill with a soft exponential falloff to avoid blown-out surfaces.",
  },
  {
    title: "Shadow Fidelity",
    description:
      "Blend diffusion AO maps with traced ray shadows so contact points stay anchored. Blur penumbras using kernels sized to light radius heuristics for believable soft shadows.",
  },
  {
    title: "Material-Aware Adjustments",
    description:
      "Classify materials (ResNet-50 fine-tune) and map to BRDF presets. Metallic surfaces require stronger Fresnel, porous surfaces benefit from subsurface scattering tweaks.",
  },
  {
    title: "Color Grading",
    description:
      "Apply ACEScg tone mapping then a mild teal-orange LUT. Use wavelet-based local contrast to reinforce micro-shadows without introducing halo artifacts.",
  },
];

const pipelineCode = `import { ControlNet, SDXLPipeline } from "@stabilityai/sdk";
import sharp from "sharp";

export async function renderSketch(buffer: Buffer, prompt: string) {
  const normalized = await sharp(buffer)
    .gamma(1.15)
    .toColourspace("lab")
    .toBuffer();

  const control = await ControlNet.fromSketch(normalized, {
    detectPose: true,
    detectDepth: true,
  });

  const pipeline = await SDXLPipeline.load({
    model: "sketch2render/sdxl-relight",
    scheduler: { type: "UniPC", cfgScale: 6.0, steps: 24 },
    lora: [
      { path: "materials/marble.ckpt", scale: 0.7 },
      { path: "lighting/soft-sunrise.ckpt", scale: 0.4 },
    ],
    controlNet: control,
  });

  const result = await pipeline.img2img({
    image: normalized,
    prompt,
    negativePrompt: "overexposed lighting, harsh shadows, plastic texture",
    strength: 0.28,
    seed: Math.random() * 1_000_000,
  });

  return sharp(result.image)
    .composite([
      { input: result.ambientOcclusion, blend: "multiply", opacity: 0.4 },
      { input: result.specularHighlights, blend: "screen", opacity: 0.25 },
    ])
    .toFormat("webp", { quality: 92 })
    .toBuffer();
}`;

const lightingCode = `const envMap = estimateHDRI(inputSketch);
const renderer = new DifferentiableRenderer({
  envMap,
  denoise: true,
  samplesPerPixel: 32,
});

const mesh = liftDepthToMesh(depthMap, { smoothness: 0.2, keepNormals: true });

const lights = [
  { type: "directional", direction: envMap.keyDirection, intensity: 1.0 },
  { type: "area", position: envMap.fillPosition, size: [4, 2], intensity: 0.35 },
  { type: "ambient", intensity: 0.12 },
];

const relit = renderer.render({
  mesh,
  lights,
  materials: fitBRDF(materialMask),
});

return blendRelitImage(relit, diffusionOutput, {
  shadowSoftness: 0.6,
  reflectionStrength: 0.4,
});`;

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="relative isolate overflow-hidden border-b border-slate-800 bg-slate-950/90">
        <div className="absolute inset-y-0 right-0 h-full w-full max-w-3xl bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.25),transparent_60%)]" />
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 pb-20 pt-20 md:flex-row md:items-center md:pb-24 md:pt-24">
          <div className="flex-1 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-700/60 bg-slate-900/60 px-4 py-1 text-xs font-semibold uppercase tracking-wide text-sky-300">
              Sketch2Render Playbook
            </span>
            <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
              Transform concept sketches into hyperrealistic renders with production-ready tooling.
            </h1>
            <p className="max-w-2xl text-lg text-slate-300">
              A blueprint for engineers, designers, and product leads to deliver photographic renders that respect the original composition while elevating lighting, materials, and detail.
            </p>
            <div className="flex flex-wrap gap-3">
              <span className="rounded-md bg-slate-900/80 px-3 py-1 text-sm text-slate-200">
                Diffusion + Differentiable Rendering
              </span>
              <span className="rounded-md bg-slate-900/80 px-3 py-1 text-sm text-slate-200">
                Natural Lighting Pipeline
              </span>
              <span className="rounded-md bg-slate-900/80 px-3 py-1 text-sm text-slate-200">
                Collaborative Review UX
              </span>
            </div>
          </div>
          <div className="w-full rounded-3xl border border-slate-800 bg-slate-900/60 p-6 text-sm shadow-2xl shadow-sky-500/10 md:max-w-sm">
            <p className="font-semibold text-slate-200">Success Criteria</p>
            <ul className="mt-3 space-y-2 text-slate-300">
              <li>⏱&nbsp;Sub-60s render latency with deterministic seed replay</li>
              <li>🌤️&nbsp;Consistent light direction across iterative edits</li>
              <li>🧪&nbsp;Automated QA via LPIPS + aesthetic scoring + reviewer loop</li>
              <li>🧩&nbsp;Composable API endpoints for integration in design systems</li>
            </ul>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-24 px-6 py-16 md:py-24">
        <section className="space-y-10">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-3xl font-semibold text-slate-50">System Architecture</h2>
              <p className="max-w-3xl text-base text-slate-300">
                Decompose the pipeline into explicit services so each step is observable, cacheable, and reproducible. Persist intermediate artifacts to accelerate reruns and audits.
              </p>
            </div>
            <div className="flex gap-3 text-xs uppercase tracking-wide text-slate-400">
              <span>Edge Upload</span>
              <span>GPU Inference</span>
              <span>Relighting</span>
              <span>Delivery</span>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {architectureStages.map((stage) => (
              <article
                key={stage.title}
                className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg shadow-slate-900/60"
              >
                <h3 className="text-lg font-semibold text-slate-100">{stage.title}</h3>
                <p className="text-sm leading-6 text-slate-300">{stage.content}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-3xl font-semibold text-slate-50">Algorithm & Model Stack</h2>
              <p className="max-w-3xl text-base text-slate-300">
                Blend diffusion with geometric priors so the generated render honors the designer&apos;s intent. LoRA adapters and ControlNet channels keep the workflow art-directable.
              </p>
            </div>
            <div className="text-xs uppercase tracking-wide text-slate-400">
              Tuning cadence: weekly LoRA, monthly base checkpoint
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/70">
            <table className="w-full table-fixed border-collapse text-left text-sm text-slate-300">
              <thead className="bg-slate-900/80 text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-6 py-4 font-medium">Layer</th>
                  <th className="px-6 py-4 font-medium">Goal</th>
                  <th className="px-6 py-4 font-medium">Suggested Tooling</th>
                  <th className="px-6 py-4 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-800/70">
                  <td className="px-6 py-5 font-semibold text-slate-100">Preprocessing</td>
                  <td className="px-6 py-5">
                    Normalize tonal range, extract geometry, and enforce consistent scale.
                  </td>
                  <td className="px-6 py-5">
                    OpenCV, MiDaS depth, MediaPipe face mesh (for people), custom denoise ops.
                  </td>
                  <td className="px-6 py-5">
                    Store metadata in XMP sidecars for deterministic reruns and audits.
                  </td>
                </tr>
                <tr className="border-t border-slate-800/70 bg-slate-900/60">
                  <td className="px-6 py-5 font-semibold text-slate-100">Diffusion Backbone</td>
                  <td className="px-6 py-5">Generate base render with realistic material response.</td>
                  <td className="px-6 py-5">
                    Hugging Face Diffusers (SDXL Turbo / SD3), xFormers, flash-attention.
                  </td>
                  <td className="px-6 py-5">
                    Keep CFG moderate; expose prompt templates for product UI to manage tone.
                  </td>
                </tr>
                <tr className="border-t border-slate-800/70">
                  <td className="px-6 py-5 font-semibold text-slate-100">Relighting</td>
                  <td className="px-6 py-5">
                    Add volumetric light, refine contact shadows, and enforce global illumination continuity.
                  </td>
                  <td className="px-6 py-5">
                    Mitsuba 3, nvdiffrast, Three.js WebGPU kernels for live preview.
                  </td>
                  <td className="px-6 py-5">
                    Cache irradiance volume per prompt cluster to accelerate re-renders.
                  </td>
                </tr>
                <tr className="border-t border-slate-800/70 bg-slate-900/60">
                  <td className="px-6 py-5 font-semibold text-slate-100">Evaluation</td>
                  <td className="px-6 py-5">
                    Score realism, lighting balance, and prompt fidelity before delivery.
                  </td>
                  <td className="px-6 py-5">
                    CLIPScore, LPIPS, aesthetic score models, human-in-the-loop QA.
                  </td>
                  <td className="px-6 py-5">
                    Feed metrics into moderation service to enforce brand and compliance rules.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-3xl font-semibold text-slate-50">Natural Lighting & Shadows</h2>
              <p className="max-w-3xl text-base text-slate-300">
                Mirror cinematography techniques: deduce the key light from the sketch, keep the bounce subtle, and layers shadows that respect material roughness.
              </p>
            </div>
            <div className="text-xs uppercase tracking-wide text-slate-400">
              Guardrails: avoid plasticity, honor intent
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {shadingGuidelines.map((guideline) => (
              <article
                key={guideline.title}
                className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg shadow-slate-900/60"
              >
                <h3 className="text-lg font-semibold text-slate-100">{guideline.title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-300">
                  {guideline.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-3xl font-semibold text-slate-50">Reference Implementation</h2>
              <p className="max-w-3xl text-base text-slate-300">
                Wire diffusion inference with relighting inside a Node.js service. The snippets below highlight sketch normalization, ControlNet conditioning, and differentiable relighting.
              </p>
            </div>
            <div className="text-xs uppercase tracking-wide text-slate-400">
              Runtime target: Node.js 20 + GPU worker
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-950">
              <div className="border-b border-slate-800 px-5 py-3 text-xs uppercase tracking-wide text-slate-400">
                renderSketch.ts
              </div>
              <pre className="scrollbar-thin scrollbar-track-slate-900 scrollbar-thumb-slate-700/70 overflow-auto p-5 text-xs leading-6 text-slate-200">
                <code>{pipelineCode}</code>
              </pre>
            </div>
            <div className="flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-950">
              <div className="border-b border-slate-800 px-5 py-3 text-xs uppercase tracking-wide text-slate-400">
                relight.ts
              </div>
              <pre className="scrollbar-thin scrollbar-track-slate-900 scrollbar-thumb-slate-700/70 overflow-auto p-5 text-xs leading-6 text-slate-200">
                <code>{lightingCode}</code>
              </pre>
            </div>
          </div>
        </section>

        <section className="space-y-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-3xl font-semibold text-slate-50">Platform & Ops</h2>
              <p className="max-w-3xl text-base text-slate-300">
                Operate as a queue-backed service with GPU autoscaling, rich observability, and tight feedback loops between ML engineers and product teams.
              </p>
            </div>
            <div className="text-xs uppercase tracking-wide text-slate-400">
              SLA Target: 99.5% weekly availability
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {tooling.map((tool) => (
              <article
                key={tool.name}
                className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg shadow-slate-900/60"
              >
                <h3 className="text-lg font-semibold text-slate-100">{tool.name}</h3>
                <ul className="space-y-2 text-sm text-slate-300">
                  {tool.items.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="text-slate-500">▹</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-6 rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 p-10 shadow-2xl shadow-sky-500/10">
          <h2 className="text-2xl font-semibold text-slate-50">Roadmap Checklist</h2>
          <ul className="grid gap-3 text-sm text-slate-300 md:grid-cols-2">
            <li>✅ Fine-tune LoRA adapters on studio-lit material datasets.</li>
            <li>✅ Implement prompt templating with retrieval-augmented context.</li>
            <li>🔄 Prototype mesh-based relighting with nvdiffrast.</li>
            <li>🔄 Launch collaborative markup (Figma-style annotations).</li>
            <li>🧭 Add guardrails for brand palettes and compliance prompts.</li>
            <li>🧭 Extend API for batch scene renders with shared light rigs.</li>
          </ul>
          <p className="text-xs uppercase tracking-wide text-slate-400">
            Deliver reproducible, photorealistic renders with transparent lighting and measurable quality.
          </p>
        </section>
      </main>

      <footer className="border-t border-slate-800 bg-slate-950/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>Sketch2Render © {new Date().getFullYear()} • Purpose-built for product, design, and ML teams.</p>
          <p className="text-slate-600">
            Stack: Next.js App Router · Tailwind · Edge Actions · GPU-backed inference
          </p>
        </div>
      </footer>
    </div>
  );
}
