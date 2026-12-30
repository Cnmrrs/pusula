// Pusula'nın RAM yardımcısı. Standart girdiden satır okur:
//   o <pid> <pid>...   her sürecin RAM'deki kendi belleği (KB), Görev Yöneticisi'nin gösterdiği sayı
//   k <pid> <pid>...   bu süreçlerin o an kullanılmayan belleği RAM'den çekilir; süreçler çalışmayı sürdürür
using System; using System.Runtime.InteropServices; using System.Text;
static class Ram {
  [StructLayout(LayoutKind.Sequential)] struct Sayac { public uint cb, hata; public UIntPtr tepeWs, ws, a, b, c, d, sayfa, tepeSayfa, ozel, ozelWs; public ulong ortak; }
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint hak, bool miras, int pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll", EntryPoint = "K32GetProcessMemoryInfo")] static extern bool Bilgi(IntPtr h, ref Sayac s, uint cb);
  [DllImport("kernel32.dll", EntryPoint = "K32EmptyWorkingSet")] static extern bool Bosalt(IntPtr h);
  static void Main() {
    string l;
    while ((l = Console.In.ReadLine()) != null) {
      var p = l.Split(' '); var c = new StringBuilder(p[0]);
      for (int i = 1; i < p.Length; i++) {
        int pid; if (!int.TryParse(p[i], out pid)) continue;
        var h = OpenProcess(0x1000u | (p[0] == "k" ? 0x100u : 0u), false, pid); long d = -1;
        if (h != IntPtr.Zero) {
          if (p[0] == "k") d = Bosalt(h) ? 1 : -1;
          else { var s = new Sayac(); s.cb = (uint)Marshal.SizeOf(s); if (Bilgi(h, ref s, s.cb)) d = (long)s.ozelWs.ToUInt64() / 1024; }
          CloseHandle(h);
        }
        c.Append(' ').Append(d);
      }
      Console.Out.WriteLine(c); Console.Out.Flush();
    }
  }
}
