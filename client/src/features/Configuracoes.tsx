import { useRef, useState } from "react";
import { toast } from "sonner";
import { Cloud, Download, RefreshCw, RotateCcw, Save, Upload } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { usePulsa } from "@/lib/store";
import type { PulsaState } from "@shared/pulsa";

const SAVE_LABEL: Record<string, string> = {
  saved: "Salvo ✓", saving: "Salvando…", error: "Falha ao salvar — tente sincronizar", idle: "Pronto",
};

export default function Configuracoes() {
  const pulsa = usePulsa() as any;
  const { state, update, saveStatus, syncNow } = pulsa;
  const s = state as PulsaState;
  const [name, setName] = useState(s.profile?.name ?? "");
  const [confirmRestore, setConfirmRestore] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function saveName() {
    const trimmed = name.trim();
    if (!trimmed) { toast.error("O nome não pode ficar vazio."); return; }
    update((prev: PulsaState) => ({ ...prev, profile: { ...prev.profile, name: trimmed } }));
    toast.success("Nome atualizado.");
  }

  function toggleMotion(checked: boolean) {
    update((prev: PulsaState) => ({ ...prev, reducedMotion: checked }));
    toast.success(checked ? "Movimento reduzido ativado." : "Movimento reduzido desativado.");
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(s, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pulsa-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Backup exportado.");
  }

  async function importBackup(file: File) {
    let data: any;
    try {
      data = JSON.parse(await file.text());
    } catch {
      toast.error("Arquivo inválido: não é um JSON legível.");
      return;
    }
    if (!data || typeof data !== "object" || typeof data.v !== "number" || !Array.isArray(data.courses)) {
      toast.error("Backup inválido: faltam os campos v/courses do Pulsa.");
      return;
    }
    if (!window.confirm("Importar este backup substituirá todos os seus dados atuais. Continuar?")) return;
    // Substitui o estado inteiro via update (o store persiste e sincroniza).
    update(() => data as PulsaState);
    toast.success("Backup importado com sucesso.");
  }

  function restoreDemo() {
    if (!confirmRestore) {
      setConfirmRestore(true);
      toast.warning("Isto substitui seus dados atuais pelos dados de demonstração. Clique de novo para confirmar.");
      return;
    }
    // Sinaliza ao store para restaurar o seed inicial (implementação do dono do store).
    if (typeof pulsa.restoreDemo === "function") {
      pulsa.restoreDemo();
      toast.success("Dados de demonstração restaurados.");
    } else if (typeof pulsa.resetToSeed === "function") {
      pulsa.resetToSeed();
      toast.success("Dados de demonstração restaurados.");
    } else {
      toast.error("Restauração indisponível nesta versão do store — seus dados não foram alterados.");
    }
    setConfirmRestore(false);
  }

  const status = typeof saveStatus === "string" ? saveStatus : (saveStatus?.status ?? "idle");
  const statusLabel = SAVE_LABEL[status] ?? "Pronto";

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Configurações</h1>
        <p className="text-sm text-muted-foreground">Perfil, acessibilidade, salvamento e backup dos seus dados.</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Perfil rápido</CardTitle>
          <CardDescription>Nome exibido na saudação do Dashboard.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="cfg-name">Nome</Label>
            <Input id="cfg-name" value={name} onChange={(e) => setName(e.target.value)} className="w-64" placeholder="Seu nome" />
          </div>
          <Button onClick={saveName} className="gap-1"><Save className="size-4" /> Salvar nome</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Movimento reduzido</CardTitle>
          <CardDescription>Desliga animações e efeitos de movimento (estrelas, ondas, transições).</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <div className="text-sm">
            <p className="font-medium">Reduzir movimento</p>
            <p className="text-muted-foreground">Recomendado se animações te incomodam ou para economizar bateria.</p>
          </div>
          <Switch checked={!!s.reducedMotion} onCheckedChange={toggleMotion} aria-label="Movimento reduzido" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Salvamento e sincronização</CardTitle>
            <CardDescription>{import.meta.env.VITE_LOCAL_ONLY === "true" ? "Nesta publicação, seus dados ficam neste navegador. Use o backup para transferir seus registros." : "Seus dados são salvos localmente na hora e sincronizam com o servidor do app quando possível."}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-xs font-medium ${status === "error" ? "bg-destructive/15 text-destructive" : status === "saved" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"}`}>
            {statusLabel}
          </span>
          <Button variant="outline" onClick={() => { syncNow?.(); toast.success("Sincronização solicitada."); }} className="gap-1">
              <RefreshCw className="size-4" /> {import.meta.env.VITE_LOCAL_ONLY === "true" ? "Salvar agora" : "Sincronizar agora"}
          </Button>
          <span className="text-xs text-muted-foreground">Última atualização: {s.updatedAt ? new Date(s.updatedAt).toLocaleString("pt-BR") : "—"}</span>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Download className="size-5 text-emerald-300" /> Importar & Exportar backup</CardTitle>
          <CardDescription>Exporte um JSON completo com tudo (pulsos, estudos, contas, sonhos, compras) ou importe um backup anterior — importar substitui tudo, com confirmação.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button onClick={exportBackup} className="gap-1 bg-emerald-400 font-semibold text-[#07130c] hover:bg-emerald-300"><Download className="size-4" /> Exportar backup</Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()} className="gap-1 border-violet-300/40 text-violet-100 hover:bg-violet-400/15"><Upload className="size-4" /> Importar backup</Button>
          <input
            ref={fileRef} type="file" accept="application/json,.json" className="hidden"
            aria-label="Importar backup JSON"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void importBackup(f); e.target.value = ""; }}
          />
          <p className="w-full text-xs text-muted-foreground">Guarde o arquivo exportado num lugar seguro. Para voltar os dados, use Importar e escolha o arquivo.</p>
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-destructive">Restaurar dados de demonstração</CardTitle>
          <CardDescription>Substitui seus dados atuais pelo conteúdo de demonstração. Use só se quiser recomeçar do zero.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={restoreDemo} className="gap-1">
            <RotateCcw className="size-4" /> {confirmRestore ? "Confirmar restauração" : "Restaurar demonstração"}
          </Button>
          {confirmRestore && <p className="mt-2 text-sm text-destructive">Tem certeza? Clique novamente para confirmar — não há desfazer.</p>}
        </CardContent>
      </Card>

      {import.meta.env.VITE_LOCAL_ONLY !== "true" && <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Cloud className="size-5 text-violet-500" /> Nuvem (Supabase / Vercel)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Hoje, o Pulsa salva seus dados <strong className="text-foreground">no navegador (local) e faz backup no servidor deste app</strong> —
            assim funciona offline e continua disponível entre visitas.
          </p>
          <p>
            Ligar o <strong className="text-foreground">Supabase do seu projeto</strong> (URL + chave anon) e publicar na <strong className="text-foreground">sua Vercel</strong> é um
            próximo passo que depende das suas credenciais — o passo a passo e o SQL pronto estão em <code className="rounded bg-muted px-1">docs/SUPABASE_E_VERCEL.md</code>.
            Nenhuma conexão externa foi feita por aqui.
          </p>
        </CardContent>
      </Card>}
    </div>
  );
}
