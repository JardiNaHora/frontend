import { dataCompleta } from "./datas";
import { somar } from "./viagens";

export async function baixarRelatorio({ de, ate, autor, observacao, viagens }) {
  const [{ default: pdfMake }, { default: fontes }] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);
  pdfMake.vfs = fontes.pdfMake.vfs;
  const total = somar(viagens);
  const periodo = `${dataCompleta(de)} a ${dataCompleta(ate)}`;
  pdfMake
    .createPdf({
      info: { title: `Relatório de viagens, ${periodo}` },
      pageSize: "A4",
      content: [
        { text: "JardiNaHora", color: "#0B5128", bold: true },
        { text: "Relatório de viagens", fontSize: 20, bold: true, margin: [0, 4, 0, 4] },
        { text: `Período: ${periodo}\nAutor: ${autor}`, margin: [0, 0, 0, 12] },
        ...(observacao ? [{ text: `Observação: ${observacao}`, margin: [0, 0, 0, 12] }] : []),
        {
          table: {
            headerRows: 1,
            widths: ["auto", "*", "*", "auto", "auto"],
            body: [
              ["Data", "Motorista", "Veículo", "Viagens", "Km"].map((text) => ({ text, bold: true })),
              ...viagens.map((v) => [dataCompleta(v.date), v.driver, v.vehicle, v.numberOfTrips, v.distanceTraveled]),
              ["Total", "", "", total.viagens, total.km].map((text) => ({ text, bold: true })),
            ],
          },
          layout: "lightHorizontalLines",
        },
      ],
      footer: (pagina, paginas) => ({ text: `${pagina} de ${paginas}`, alignment: "right", margin: [0, 10, 40, 0] }),
    })
    .download(`relatorio-${de}-a-${ate}.pdf`);
}
