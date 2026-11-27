import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Modal,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { Edit2, Trash2, X, AlertTriangle } from "lucide-react-native";
import {
  useListarCupons,
  useCriarCupom,
  getListarCuponsQueryKey,
} from "../../api/generated/endpoints/cupom-controller/cupom-controller";
import {
  useListar as useListarPromocoes,
  useCriar as useCriarPromocao,
  useAlternarStatus as useAlternarStatusPromocao,
  getListarQueryKey as getListarPromocoesQueryKey,
} from "../../api/generated/endpoints/promocao-controller/promocao-controller";
import {
  useListarCursos,
  getListarCursosQueryKey,
} from "../../api/generated/endpoints/curso-controller/curso-controller";
import { AXIOS_INSTANCE } from "../../api/axios-instance";
import { formatCurrency } from "../../utils/formatters";
import { useToastStore } from "../../store/toast-store";
import { useAccessibilityStore } from "../../store/accessibility-store";

const toJavaLocalDateTime = (date: Date) => date.toISOString().slice(0, 19);

export default function AdminMarketingScreen() {
  const queryClient = useQueryClient();
  const showToast = useToastStore((s) => s.showToast);
  const { darkMode, highContrast } = useAccessibilityStore();

  const [codigo, setCodigo] = useState("");
  const [valorDesconto, setValorDesconto] = useState("");

  // Estados do Modal de Edição de Cupom
  const [cupomEditando, setCupomEditando] = useState<any | null>(null);
  const [editCodigo, setEditCodigo] = useState("");
  const [editValor, setEditValor] = useState("");
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  // Estados do Modal Estilizado de Exclusão de Cupom
  const [cupomExcluindo, setCupomExcluindo] = useState<any | null>(null);
  const [excluindoCupom, setExcluindoCupom] = useState(false);

  const [nomeCampanha, setNomeCampanha] = useState("");
  const [novoValorPromo, setNovoValorPromo] = useState("");
  const [cursoPromoId, setCursoPromoId] = useState<string>("");

  const { data: cuponsData, isLoading: loadingCupons } = useListarCupons();
  const { data: promocoesData, isLoading: loadingPromos } =
    useListarPromocoes();
  const { data: cursosAtivosData } = useListarCursos();

  const criarCupomMutation = useCriarCupom();
  const criarPromoMutation = useCriarPromocao();
  const togglePromoMutation = useAlternarStatusPromocao();

  const cupons = Array.isArray(cuponsData) ? cuponsData : [];
  const promocoes = Array.isArray(promocoesData) ? promocoesData : [];
  const cursosAtivos = Array.isArray(cursosAtivosData) ? cursosAtivosData : [];

  const handleCriarCupomRapido = async () => {
    const valorNum = parseFloat(valorDesconto.replace(",", "."));
    if (!codigo.trim() || isNaN(valorNum) || valorNum <= 0) {
      showToast({
        type: "warning",
        title: "Campos obrigatórios",
        message: "Informe o código do cupom e um valor maior que zero.",
      });
      return;
    }

    const ontem = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const trintaDiasDepois = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const todosCursosIds = cursosAtivos
      .map((c: any) => String(c.id))
      .filter(Boolean);

    try {
      await criarCupomMutation.mutateAsync({
        data: {
          codigo: codigo.trim().toUpperCase(),
          valor: valorNum,
          cuponInitialDate: toJavaLocalDateTime(ontem),
          cuponExpiration: toJavaLocalDateTime(trintaDiasDepois),
          cursoIds: todosCursosIds.length > 0 ? todosCursosIds : undefined,
        },
      });
      await queryClient.invalidateQueries({
        queryKey: getListarCuponsQueryKey(),
      });
      setCodigo("");
      setValorDesconto("");
      showToast({
        type: "success",
        title: "Cupom criado!",
        message: "Ative a chave na lista abaixo para liberá-lo aos alunos.",
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || "Verifique se este código já existe.";
      showToast({
        type: "error",
        title: "Erro ao criar cupom",
        message: msg,
      });
    }
  };

  const abrirModalEdicaoCupom = (cupom: any) => {
    setCupomEditando(cupom);
    setEditCodigo(String(cupom.codigo || ""));
    setEditValor(String(cupom.valor ?? ""));
  };

  const handleSalvarEdicaoCupom = async () => {
    if (!cupomEditando?.id) return;
    const valorNum = parseFloat(editValor.replace(",", "."));
    if (!editCodigo.trim() || isNaN(valorNum) || valorNum <= 0) {
      showToast({
        type: "warning",
        title: "Dados inválidos",
        message:
          "Informe um código válido e um valor de desconto maior que zero.",
      });
      return;
    }

    try {
      setSalvandoEdicao(true);
      await AXIOS_INSTANCE.patch(`/cupons/${cupomEditando.id}`, {
        codigo: editCodigo.trim().toUpperCase(),
        valor: valorNum,
      });
      await queryClient.invalidateQueries({
        queryKey: getListarCuponsQueryKey(),
      });
      setCupomEditando(null);
      showToast({
        type: "success",
        title: "Cupom atualizado!",
        message: "As alterações foram salvas com sucesso.",
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || "Não foi possível atualizar o cupom.";
      showToast({
        type: "error",
        title: "Erro ao editar cupom",
        message: msg,
      });
    } finally {
      setSalvandoEdicao(false);
    }
  };

  const confirmarExclusaoCupom = async () => {
    if (!cupomExcluindo?.id) return;
    try {
      setExcluindoCupom(true);
      await AXIOS_INSTANCE.delete(`/cupons/${cupomExcluindo.id}`);
      await queryClient.invalidateQueries({
        queryKey: getListarCuponsQueryKey(),
      });
      const codigoExcluido = cupomExcluindo.codigo;
      setCupomExcluindo(null);
      showToast({
        type: "success",
        title: "Cupom excluído!",
        message: `O cupom "${codigoExcluido}" foi removido.`,
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || "Não foi possível excluir o cupom.";
      showToast({
        type: "error",
        title: "Erro ao excluir",
        message: msg,
      });
    } finally {
      setExcluindoCupom(false);
    }
  };

  const handleCriarPromocao = async () => {
    const valorNum = parseFloat(novoValorPromo.replace(",", "."));
    if (
      !nomeCampanha.trim() ||
      !cursoPromoId ||
      isNaN(valorNum) ||
      valorNum <= 0
    ) {
      showToast({
        type: "warning",
        title: "Atenção",
        message:
          "Preencha o nome da campanha, selecione um curso e informe o novo valor.",
      });
      return;
    }

    const ontem = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const trintaDiasDepois = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    try {
      await criarPromoMutation.mutateAsync({
        data: {
          nomeCampanha: nomeCampanha.trim(),
          cursoId: cursoPromoId,
          novoValor: valorNum,
          dataInicio: toJavaLocalDateTime(ontem),
          dataExpiracao: toJavaLocalDateTime(trintaDiasDepois),
        },
      });
      await queryClient.invalidateQueries({
        queryKey: getListarPromocoesQueryKey(),
      });
      await queryClient.invalidateQueries({
        queryKey: getListarCursosQueryKey(),
      });
      setNomeCampanha("");
      setNovoValorPromo("");
      setCursoPromoId("");
      showToast({
        type: "success",
        title: "Campanha criada!",
        message:
          "Ative a promoção na lista abaixo para aplicar o preço promocional.",
      });
    } catch {
      showToast({
        type: "error",
        title: "Erro ao criar promoção",
        message: "Não foi possível registrar a campanha promocional.",
      });
    }
  };

  const handleToggleCupom = async (id: string, status: boolean) => {
    try {
      await AXIOS_INSTANCE.patch(`/cupons/${id}/status`, { status });
      await queryClient.invalidateQueries({
        queryKey: getListarCuponsQueryKey(),
      });
      showToast({
        type: "success",
        title: status ? "Cupom Ativado" : "Cupom Desativado",
      });
    } catch {
      showToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível alterar o estado do cupom.",
      });
    }
  };

  const handleTogglePromo = async (id: string, status: boolean) => {
    try {
      await togglePromoMutation.mutateAsync({ id, data: { status } });
      await queryClient.invalidateQueries({
        queryKey: getListarPromocoesQueryKey(),
      });
      await queryClient.invalidateQueries({
        queryKey: getListarCursosQueryKey(),
      });
      showToast({
        type: "success",
        title: status ? "Promoção Ativada!" : "Promoção Desativada",
      });
    } catch {
      showToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível alterar o estado da promoção.",
      });
    }
  };

  // Cores dinâmicas para os Modais (respeitam Dark Mode e Alto Contraste)
  const modalCardBg = highContrast
    ? "#0a0a0a"
    : darkMode
      ? "#1e293b"
      : "#ffffff";
  const modalTitleColor = highContrast || darkMode ? "#f8fafc" : "#111827";
  const modalTextColor = highContrast
    ? "#e5e7eb"
    : darkMode
      ? "#cbd5e1"
      : "#4b5563";
  const modalBorderColor = highContrast
    ? "#ffb400"
    : darkMode
      ? "#334155"
      : "#e5e7eb";

  return (
    <ScrollView
      className="flex-1 bg-surface"
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      keyboardShouldPersistTaps="handled"
    >
      <View className="bg-white rounded-2xl p-4 mb-5 border border-gray-100 shadow-sm">
        <Text className="font-poppins-bold text-sm text-gray-900 mb-3">
          Criar Novo Cupom (Validade: 30 dias)
        </Text>
        <View className="flex-row gap-2 mb-3">
          <TextInput
            placeholder="Código (ex: WNS20)"
            value={codigo}
            onChangeText={setCodigo}
            autoCapitalize="characters"
            className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 font-poppins text-sm text-gray-900"
          />
          <TextInput
            placeholder="Valor R$ (10.00)"
            value={valorDesconto}
            onChangeText={setValorDesconto}
            keyboardType="decimal-pad"
            className="w-36 border border-gray-200 rounded-xl px-3 py-2.5 font-poppins text-sm text-gray-900"
          />
        </View>
        <TouchableOpacity
          onPress={handleCriarCupomRapido}
          disabled={criarCupomMutation.isPending}
          className="bg-brand py-3 rounded-xl items-center"
        >
          {criarCupomMutation.isPending ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Text className="text-white font-poppins-bold text-xs">
              CRIAR CUPOM
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <Text className="font-poppins-bold text-base text-gray-900 mb-2">
        Cupons Cadastrados
      </Text>
      {loadingCupons ? (
        <ActivityIndicator color="#b30016" className="my-4" />
      ) : (
        cupons.map((cupom: any, idx: number) => {
          const ativo = Boolean(cupom.isCupponActive ?? cupom.cupponActive);
          return (
            <View
              key={String(cupom?.id ?? idx)}
              className="bg-white rounded-xl p-4 mb-2.5 flex-row justify-between items-center border border-gray-100"
            >
              <View className="flex-1 mr-2">
                <Text className="font-poppins-bold text-sm text-gray-900">
                  {cupom.codigo}
                </Text>
                <Text className="font-poppins text-xs text-brand">
                  Desconto: {formatCurrency(cupom.valor)}
                </Text>
              </View>

              <View className="flex-row items-center gap-2">
                <TouchableOpacity
                  onPress={() => abrirModalEdicaoCupom(cupom)}
                  className="p-2 bg-blue-50 rounded-lg border border-blue-200"
                >
                  <Edit2 size={15} color="#2563eb" />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setCupomExcluindo(cupom)}
                  className="p-2 bg-red-50 rounded-lg border border-red-200"
                >
                  <Trash2 size={15} color="#dc2626" />
                </TouchableOpacity>

                <Switch
                  value={ativo}
                  onValueChange={(val) =>
                    handleToggleCupom(String(cupom.id), val)
                  }
                  trackColor={{ false: "#d1d5db", true: "#15803d" }}
                />
              </View>
            </View>
          );
        })
      )}

      <View className="bg-white rounded-2xl p-4 mt-5 mb-5 border border-gray-100 shadow-sm">
        <Text className="font-poppins-bold text-sm text-gray-900 mb-3">
          Nova Campanha Promocional (30 dias)
        </Text>
        <View className="flex-row gap-2 mb-3">
          <TextInput
            placeholder="Campanha (ex: Turmas 2026)"
            value={nomeCampanha}
            onChangeText={setNomeCampanha}
            className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 font-poppins text-sm text-gray-900"
          />
          <TextInput
            placeholder="Novo R$ (35.00)"
            value={novoValorPromo}
            onChangeText={setNovoValorPromo}
            keyboardType="decimal-pad"
            className="w-36 border border-gray-200 rounded-xl px-3 py-2.5 font-poppins text-sm text-gray-900"
          />
        </View>

        <Text className="text-xs font-poppins-semibold text-gray-600 mb-2">
          Selecione o Curso da Promoção:
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-3"
        >
          {cursosAtivos.map((c: any, idx: number) => {
            const idCurso = String(c?.id ?? idx);
            const selecionado = cursoPromoId === idCurso;
            return (
              <TouchableOpacity
                key={idCurso}
                onPress={() => setCursoPromoId(idCurso)}
                className={`mr-2 px-3.5 py-2 rounded-xl border ${
                  selecionado
                    ? "bg-brand border-brand"
                    : "bg-gray-50 border-gray-200"
                }`}
              >
                <Text
                  className={`font-poppins-bold text-xs ${
                    selecionado ? "text-white" : "text-gray-800"
                  }`}
                >
                  {c.titulo} ({formatCurrency(c.preco)})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <TouchableOpacity
          onPress={handleCriarPromocao}
          disabled={criarPromoMutation.isPending}
          className="bg-gray-900 py-3 rounded-xl items-center"
        >
          {criarPromoMutation.isPending ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Text className="text-white font-poppins-bold text-xs">
              CRIAR PROMOÇÃO
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <Text className="font-poppins-bold text-base text-gray-900 mb-2">
        Campanhas Promocionais (/promocoes)
      </Text>
      {loadingPromos ? (
        <ActivityIndicator color="#b30016" className="my-4" />
      ) : (
        promocoes.map((promo: any, idx: number) => {
          const ativa = Boolean(promo.isAtiva ?? promo.ativa);
          return (
            <View
              key={String(promo?.id ?? idx)}
              className="bg-white rounded-xl p-4 mb-2.5 flex-row justify-between items-center border border-gray-100"
            >
              <View className="flex-1 mr-3">
                <Text className="font-poppins-bold text-sm text-gray-900">
                  {promo.nomeCampanha}
                </Text>
                <Text className="font-poppins text-xs text-gray-500">
                  {promo.tituloCurso || ""}
                </Text>
                <Text className="font-poppins-bold text-xs text-green-700 mt-0.5">
                  Valor promocional: {formatCurrency(promo.novoValor)}
                </Text>
              </View>
              <Switch
                value={ativa}
                onValueChange={(val) =>
                  handleTogglePromo(String(promo.id), val)
                }
                trackColor={{ false: "#d1d5db", true: "#b30016" }}
              />
            </View>
          );
        })
      )}

      {/* Modal de Edição de Cupom */}
      <Modal visible={!!cupomEditando} animationType="slide" transparent>
        <View className="flex-1 bg-black/60 justify-end">
          <View
            style={{
              backgroundColor: modalCardBg,
              borderTopWidth: highContrast ? 2 : 0,
              borderColor: modalBorderColor,
            }}
            className="rounded-t-3xl p-6"
          >
            <View className="flex-row justify-between items-center mb-4">
              <Text
                style={{ color: modalTitleColor }}
                className="text-lg font-poppins-bold"
              >
                Editar Cupom
              </Text>
              <TouchableOpacity onPress={() => setCupomEditando(null)}>
                <X size={24} color={modalTextColor} />
              </TouchableOpacity>
            </View>

            <Text
              style={{ color: modalTextColor }}
              className="text-xs font-poppins-semibold mb-1"
            >
              Código do Cupom
            </Text>
            <TextInput
              placeholder="Ex: WNS20"
              placeholderTextColor="#9ca3af"
              value={editCodigo}
              onChangeText={setEditCodigo}
              autoCapitalize="characters"
              style={{ color: modalTitleColor, borderColor: modalBorderColor }}
              className="border rounded-xl px-3.5 py-2.5 font-poppins text-sm mb-3"
            />

            <Text
              style={{ color: modalTextColor }}
              className="text-xs font-poppins-semibold mb-1"
            >
              Valor do Desconto (R$)
            </Text>
            <TextInput
              placeholder="10.00"
              placeholderTextColor="#9ca3af"
              value={editValor}
              onChangeText={setEditValor}
              keyboardType="decimal-pad"
              style={{ color: modalTitleColor, borderColor: modalBorderColor }}
              className="border rounded-xl px-3.5 py-2.5 font-poppins text-sm mb-5"
            />

            <TouchableOpacity
              onPress={handleSalvarEdicaoCupom}
              disabled={salvandoEdicao}
              className="bg-brand py-4 rounded-xl items-center mb-2"
            >
              {salvandoEdicao ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text className="text-white font-poppins-bold text-sm">
                  SALVAR ALTERAÇÕES
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal Estilizado de Confirmação de Exclusão */}
      <Modal
        visible={!!cupomExcluindo}
        animationType="fade"
        transparent
        onRequestClose={() => {
          if (!excluindoCupom) {
            setCupomExcluindo(null);
          }
        }}
      >
        <View className="flex-1 bg-black/60 justify-center items-center px-6">
          <View
            style={{
              backgroundColor: modalCardBg,
              borderColor: modalBorderColor,
              borderWidth: highContrast ? 2 : 1,
            }}
            className="w-full max-w-sm rounded-3xl p-6 shadow-2xl items-center"
          >
            <View className="w-14 h-14 rounded-full bg-red-100 items-center justify-center mb-4">
              <AlertTriangle size={28} color="#b30016" />
            </View>

            <Text
              style={{ color: modalTitleColor }}
              className="text-lg font-poppins-bold text-center mb-1.5"
            >
              Excluir Cupom?
            </Text>

            <Text
              style={{ color: modalTextColor }}
              className="text-xs font-poppins text-center leading-5 mb-6"
            >
              Tem certeza que deseja excluir permanentemente o cupom{" "}
              <Text className="font-poppins-bold text-brand">
                {cupomExcluindo?.codigo}
              </Text>
              ? Esta ação não poderá ser desfeita.
            </Text>

            <View className="flex-row gap-3 w-full">
              <TouchableOpacity
                onPress={() => setCupomExcluindo(null)}
                disabled={excluindoCupom}
                style={{ borderColor: modalBorderColor }}
                className="flex-1 py-3.5 rounded-xl border items-center justify-center"
              >
                <Text
                  style={{ color: modalTitleColor }}
                  className="font-poppins-bold text-xs"
                >
                  CANCELAR
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={confirmarExclusaoCupom}
                disabled={excluindoCupom}
                className="flex-1 py-3.5 rounded-xl bg-brand items-center justify-center flex-row"
              >
                {excluindoCupom ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <>
                    <Trash2 size={14} color="#ffffff" />
                    <Text className="text-white font-poppins-bold text-xs ml-1.5">
                      EXCLUIR
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
