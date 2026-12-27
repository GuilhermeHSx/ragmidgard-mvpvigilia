// Instalador da Vigília de MVP: leva o app.zip e o instalar.ps1 dentro do .exe e roda a instalação.
// Compilado pelo montar.ps1 com o csc do .NET Framework (vem no Windows).
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

static class Instalador {
  const string Nome = "Vigília de MVP";

  [STAThread]
  static int Main(string[] args) {
    Application.EnableVisualStyles();
    bool silencioso = Array.Exists(args, a => a.Equals("/silent", StringComparison.OrdinalIgnoreCase));
    if (silencioso) { string erro; return Instalar(out erro) ? 0 : 1; }
    Application.Run(new Tela());
    return 0;
  }

  // extrai os dois arquivos pra uma pasta temporária e roda o instalar.ps1 (sem janela)
  public static bool Instalar(out string erro) {
    erro = null;
    string tmp = Path.Combine(Path.GetTempPath(), "vigilia-setup-" + Guid.NewGuid().ToString("N"));
    try {
      Directory.CreateDirectory(tmp);
      Extrair("app.zip", Path.Combine(tmp, "app.zip"));
      Extrair("instalar.ps1", Path.Combine(tmp, "instalar.ps1"));
      var psi = new ProcessStartInfo("powershell.exe",
        "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + Path.Combine(tmp, "instalar.ps1") + "\" -Silencioso");
      psi.UseShellExecute = false; psi.CreateNoWindow = true;
      psi.RedirectStandardError = true; psi.RedirectStandardOutput = true;
      psi.WorkingDirectory = tmp;
      using (var p = Process.Start(psi)) {
        string saida = p.StandardOutput.ReadToEnd();
        string err = p.StandardError.ReadToEnd();
        p.WaitForExit();
        if (p.ExitCode != 0) { erro = (err + "\n" + saida).Trim(); if (erro.Length == 0) erro = "código " + p.ExitCode; return false; }
      }
      return true;
    } catch (Exception e) { erro = e.Message; return false; }
    finally { try { Directory.Delete(tmp, true); } catch { } }
  }

  static void Extrair(string recurso, string destino) {
    using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(recurso))
    using (FileStream f = File.Create(destino)) {
      if (s == null) throw new Exception("O instalador está incompleto (falta " + recurso + ").");
      s.CopyTo(f);
    }
  }

  class Tela : Form {
    Label texto; ProgressBar barra; Button bInstalar, bCancelar;
    public Tela() {
      Text = "Instalar " + Nome;
      try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
      FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false; MinimizeBox = false;
      StartPosition = FormStartPosition.CenterScreen;
      AutoScaleMode = AutoScaleMode.Dpi; ClientSize = new Size(460, 190);
      Font = new Font("Segoe UI", 9.5f);
      var titulo = new Label { Text = Nome, Font = new Font("Segoe UI Semibold", 15f), AutoSize = true, Location = new Point(20, 16) };
      texto = new Label {
        Text = "Timers de MVP do Midgard Eternal, com avisos perto do relógio, bestiário e farm de zeny.\n" +
               "Instala só pra este usuário (não pede administrador) e se atualiza sozinho com o site do Midgard.",
        Location = new Point(22, 56), Size = new Size(420, 56) };
      barra = new ProgressBar { Location = new Point(22, 118), Size = new Size(416, 14), Style = ProgressBarStyle.Marquee, Visible = false };
      bInstalar = new Button { Text = "Instalar", Location = new Point(250, 146), Size = new Size(92, 30) };
      bCancelar = new Button { Text = "Cancelar", Location = new Point(348, 146), Size = new Size(90, 30) };
      bInstalar.Click += (s, e) => Comecar();
      bCancelar.Click += (s, e) => Close();
      AcceptButton = bInstalar; CancelButton = bCancelar;
      Controls.AddRange(new Control[] { titulo, texto, barra, bInstalar, bCancelar });
    }
    void Comecar() {
      bInstalar.Enabled = false; bCancelar.Enabled = false; barra.Visible = true;
      texto.Text = "Instalando… (leva uns segundos)";
      var t = new Thread(() => {
        string erro; bool ok = Instalar(out erro);
        BeginInvoke((Action)(() => {
          barra.Visible = false;
          if (ok) MessageBox.Show(this, Nome + " instalada!\n\nO atalho está na área de trabalho e no menu Iniciar. O programa já abriu e fica perto do relógio.", Nome, MessageBoxButtons.OK, MessageBoxIcon.Information);
          else MessageBox.Show(this, "Não deu pra instalar:\n\n" + erro, Nome, MessageBoxButtons.OK, MessageBoxIcon.Error);
          Close();
        }));
      });
      t.IsBackground = true; t.Start();
    }
  }
}
