import MapIcon from "@mui/icons-material/PlaceOutlined";
import HorarioIcon from "@mui/icons-material/Schedule";
import AvisoIcon from "@mui/icons-material/NotificationsNone";
import HistoricoIcon from "@mui/icons-material/History";
import RelatorioIcon from "@mui/icons-material/DescriptionOutlined";
import OcorrenciaIcon from "@mui/icons-material/EditCalendarOutlined";
import VeiculoIcon from "@mui/icons-material/AirportShuttleOutlined";
import CadastroIcon from "@mui/icons-material/ManageAccountsOutlined";

export const PRINCIPAIS = [
  { para: "/home", nome: "Rastreio", Icone: MapIcon },
  { para: "/viagens", nome: "Horários", Icone: HorarioIcon },
  { para: "/notificacoes", nome: "Avisos", Icone: AvisoIcon },
];
export const OUTRAS = [{ para: "/historico-viagens", nome: "Histórico de viagens", Icone: HistoricoIcon }];
export const ADMINISTRACAO = [
  { para: "/relatorio-criar", nome: "Relatório", Icone: RelatorioIcon },
  { para: "/ocorrencia", nome: "Ocorrência", Icone: OcorrenciaIcon },
  { para: "/registrar-veiculo", nome: "Veículo", Icone: VeiculoIcon },
  { para: "/gerenciar-cadastro", nome: "Cadastros", Icone: CadastroIcon },
];
export const endereco = (caminho) => (import.meta.env.REACT_APP_BACKEND_URL || "http://localhost:8080") + caminho;
