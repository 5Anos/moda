import React, { useState } from 'react';
import { Check, Layers, Scissors } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { cm2ToM2 } from '../../engine/textileRecovery';

export const MaterialsView: React.FC = () => {
  const {
    t,
    language,
    garments,
    inventory,
    updateGarmentPanel,
    confirmGarmentDisassembly,
    setActiveSection,
    loadUatStarterSuite,
  } = useStudio();

  const [activeTab, setActiveTab] = useState<'recovery' | 'library'>('recovery');
  const [selectedGarmentId, setSelectedGarmentId] = useState<string>(garments[0]?.id || '');
  const [editingPanelKey, setEditingPanelKey] = useState<string | null>(null);
  const [draftLength, setDraftLength] = useState<string>('');
  const [draftWidth, setDraftWidth] = useState<string>('');
  const [draftDamage, setDraftDamage] = useState<string>('');

  const selectedGarment =
    garments.find((g) => g.id === selectedGarmentId) ?? garments[0] ?? null;

  const startEdit = (panelId: string, lengthCm: number, widthCm: number, damagePercent: number) => {
    setEditingPanelKey(panelId);
    setDraftLength(String(lengthCm));
    setDraftWidth(String(widthCm));
    setDraftDamage(String(damagePercent));
  };

  const savePanelEdit = async (garmentId: string, panelId: string) => {
    await updateGarmentPanel(garmentId, panelId, {
      lengthCm: Math.max(5, Number(draftLength) || 10),
      widthCm: Math.max(5, Number(draftWidth) || 10),
      damagePercent: Math.min(100, Math.max(0, Number(draftDamage) || 0)),
      provenance: 'physically_measured',
    });
    setEditingPanelKey(null);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-[#E5DFD5]">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#141413] font-normal">
            {t.materials.title}
          </h1>
          <p className="text-sm text-[#5C564F] max-w-2xl">{t.materials.subtitle}</p>
        </div>

        {/* Segmented tab control */}
        <div className="flex items-center gap-1 p-1 bg-[#F2EDE6] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('recovery')}
            className={`px-4 py-2 text-xs transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'recovery'
                ? 'bg-white text-[#141413] font-medium'
                : 'text-[#5C564F] hover:text-[#141413]'
            }`}
          >
            {t.materials.recoveryTab}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`px-4 py-2 text-xs transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'library'
                ? 'bg-white text-[#141413] font-medium'
                : 'text-[#5C564F] hover:text-[#141413]'
            }`}
          >
            {t.materials.libraryTab} ({inventory.length})
          </button>
        </div>
      </div>

      {activeTab === 'recovery' ? (
        garments.length === 0 ? (
          <div className="bg-white border border-[#E5DFD5] p-10 text-center space-y-4">
            <Scissors className="w-6 h-6 text-[#8C7355] mx-auto" />
            <p className="text-sm text-[#5C564F]">{t.wardrobe.emptyDesc}</p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => void loadUatStarterSuite()}
                className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
              >
                {t.wardrobe.loadUatPack}
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('add_garment')}
                className="px-5 py-2.5 border border-[#141413] text-[#141413] text-xs font-medium cursor-pointer"
              >
                {t.wardrobe.addGarment}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Garment Selector Sidebar */}
            <div className="lg:col-span-4 space-y-2">
              <p className="text-xs text-[#5C564F] mb-3">
                {language === 'en' ? 'Select Garment to Inspect Panels' : 'Seleciona Peça para Analisar Painéis'}
              </p>
              {garments.map((g) => {
                const isSelected = selectedGarment?.id === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGarmentId(g.id)}
                    className={`w-full text-left p-4 border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                        : 'bg-white text-[#141413] border-[#E5DFD5] hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{g.name}</span>
                      <span
                        className="w-3 h-3 border border-white/40 shrink-0"
                        style={{ backgroundColor: g.mainColorHex }}
                      />
                    </div>
                    <p
                      className={`text-xs mt-1 font-mono tabular-nums ${
                        isSelected ? 'text-[#C7B8A1]' : 'text-[#5C564F]'
                      }`}
                    >
                      {g.recoveredPanels.length} painéis · {cm2ToM2(g.usableCuttingAreaCm2).toFixed(2)} m²
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Selected Garment 4-Tier Recovery Breakdown & Panels */}
            {selectedGarment && (
              <div className="lg:col-span-8 space-y-6">
                {/* 4 Separate Recovery Records */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-white border border-[#E5DFD5] p-4">
                    <p className="text-[11px] text-[#5C564F]">{t.materials.originalArea}</p>
                    <p className="font-mono text-lg text-[#141413] mt-1 tabular-nums">
                      {cm2ToM2(selectedGarment.originalAreaCm2).toFixed(2)} m²
                    </p>
                  </div>
                  <div className="bg-white border border-[#E5DFD5] p-4">
                    <p className="text-[11px] text-[#5C564F]">{t.materials.estimatedRecoverable}</p>
                    <p className="font-mono text-lg text-[#141413] mt-1 tabular-nums">
                      {cm2ToM2(selectedGarment.estimatedRecoverableAreaCm2).toFixed(2)} m²
                    </p>
                  </div>
                  <div className="bg-white border border-[#E5DFD5] p-4">
                    <p className="text-[11px] text-[#5C564F]">{t.materials.confirmedRecovered}</p>
                    <p className="font-mono text-lg text-[#1B6B4A] mt-1 tabular-nums">
                      {cm2ToM2(selectedGarment.confirmedRecoveredAreaCm2).toFixed(2)} m²
                    </p>
                  </div>
                  <div className="bg-white border border-[#E5DFD5] p-4">
                    <p className="text-[11px] text-[#5C564F]">{t.materials.usableCutting}</p>
                    <p className="font-mono text-lg text-[#141413] mt-1 tabular-nums">
                      {cm2ToM2(selectedGarment.usableCuttingAreaCm2).toFixed(2)} m²
                    </p>
                  </div>
                </div>

                {/* Disassembly Confirmation Action */}
                <div className="bg-white border border-[#E5DFD5] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="font-editorial text-2xl text-[#141413]">
                      {selectedGarment.name}
                    </h2>
                    <p className="text-xs text-[#5C564F]">
                      {language === 'en'
                        ? 'Conservative calculation deducts 1.5 cm seam allowances, irregular shapes, visible damage, and 14% cutting margin.'
                        : 'Cálculo conservador deduz 1,5 cm de margem de costura, formas irregulares, danos visíveis e 14% de perda de corte.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void confirmGarmentDisassembly(selectedGarment.id)}
                    className={`px-4 py-2.5 text-xs font-medium whitespace-nowrap inline-flex items-center gap-2 cursor-pointer ${
                      selectedGarment.disassemblyConfirmed
                        ? 'border border-[#1B6B4A] text-[#1B6B4A] bg-[#FAF8F5]'
                        : 'bg-[#141413] text-[#FAF8F5] hover:bg-[#2B2A27]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      {selectedGarment.disassemblyConfirmed
                        ? t.materials.disassemblyConfirmed
                        : t.materials.confirmDisassembly}
                    </span>
                  </button>
                </div>

                {/* Per-Panel Table */}
                <div className="bg-white border border-[#E5DFD5] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5DFD5] text-[#5C564F]">
                        <th className="py-3 px-4 font-medium">
                          {language === 'en' ? 'Panel Section' : 'Painel Têxtil'}
                        </th>
                        <th className="py-3 px-3 font-medium">
                          {language === 'en' ? 'Dimensions (L × W)' : 'Dimensões (C × L)'}
                        </th>
                        <th className="py-3 px-3 font-medium text-right">
                          {language === 'en' ? 'Usable Area' : 'Área Útil'}
                        </th>
                        <th className="py-3 px-3 font-medium">
                          {language === 'en' ? 'Grain / Damage' : 'Fio / Dano'}
                        </th>
                        <th className="py-3 px-3 font-medium">
                          {language === 'en' ? 'Provenance' : 'Origem'}
                        </th>
                        <th className="py-3 px-4 font-medium text-right">
                          {language === 'en' ? 'Action' : 'Ação'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EDE6]">
                      {selectedGarment.recoveredPanels.map((panel) => {
                        const isEditing = editingPanelKey === panel.id;
                        return (
                          <tr key={panel.id} className="hover:bg-[#FAF8F5]">
                            <td className="py-3.5 px-4 font-medium text-[#141413]">
                              {panel.name}
                              <span className="block text-[11px] font-normal text-[#5C564F]">
                                {panel.shape} · {panel.usability}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 font-mono tabular-nums text-[#141413]">
                              {isEditing ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    aria-label="Length cm"
                                    value={draftLength}
                                    onChange={(e) => setDraftLength(e.target.value)}
                                    className="w-14 border border-[#141413] px-1.5 py-1 bg-white"
                                  />
                                  <span>×</span>
                                  <input
                                    type="number"
                                    aria-label="Width cm"
                                    value={draftWidth}
                                    onChange={(e) => setDraftWidth(e.target.value)}
                                    className="w-14 border border-[#141413] px-1.5 py-1 bg-white"
                                  />
                                </div>
                              ) : (
                                `${panel.lengthCm} × ${panel.widthCm} cm`
                              )}
                            </td>
                            <td className="py-3.5 px-3 font-mono tabular-nums text-right text-[#141413]">
                              {panel.usableAreaCm2} cm²
                            </td>
                            <td className="py-3.5 px-3 text-[#5C564F]">
                              {isEditing ? (
                                <input
                                  type="number"
                                  aria-label="Damage percent"
                                  value={draftDamage}
                                  onChange={(e) => setDraftDamage(e.target.value)}
                                  className="w-14 border border-[#141413] px-1.5 py-1 bg-white font-mono"
                                />
                              ) : (
                                `${panel.grainDirection} · ${panel.damagePercent}%`
                              )}
                            </td>
                            <td className="py-3.5 px-3 text-[#5C564F]">
                              {t.provenance[panel.provenance]}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              {isEditing ? (
                                <div className="inline-flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => void savePanelEdit(selectedGarment.id, panel.id)}
                                    className="text-[#1B6B4A] font-medium hover:underline cursor-pointer"
                                  >
                                    {t.common.save}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingPanelKey(null)}
                                    className="text-[#5C564F] hover:underline cursor-pointer"
                                  >
                                    {t.common.cancel}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    startEdit(
                                      panel.id,
                                      panel.lengthCm,
                                      panel.widthCm,
                                      panel.damagePercent,
                                    )
                                  }
                                  className="text-[#141413] hover:underline cursor-pointer"
                                >
                                  {t.materials.editDimensions}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )
      ) : (
        /* Material Library Inventory Tab */
        <div className="space-y-6">
          {inventory.length === 0 ? (
            <div className="bg-white border border-[#E5DFD5] p-10 text-center space-y-4">
              <Layers className="w-6 h-6 text-[#8C7355] mx-auto" />
              <p className="text-sm text-[#5C564F] max-w-xl mx-auto">{t.materials.emptyLibrary}</p>
              <button
                type="button"
                onClick={() => setActiveTab('recovery')}
                className="px-5 py-2.5 bg-[#141413] text-[#FAF8F5] text-xs font-medium cursor-pointer"
              >
                {t.materials.recoveryTab}
              </button>
            </div>
          ) : (
            <div className="bg-white border border-[#E5DFD5] overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5DFD5] text-[#5C564F]">
                    <th className="py-3 px-4 font-medium">
                      {language === 'en' ? 'Recovered Panel' : 'Painel Recuperado'}
                    </th>
                    <th className="py-3 px-3 font-medium">
                      {language === 'en' ? 'Source Garment' : 'Peça Original'}
                    </th>
                    <th className="py-3 px-3 font-medium">
                      {language === 'en' ? 'Material' : 'Tecido'}
                    </th>
                    <th className="py-3 px-3 font-medium text-right">{t.materials.totalArea}</th>
                    <th className="py-3 px-3 font-medium text-right">{t.materials.reservedArea}</th>
                    <th className="py-3 px-3 font-medium text-right">{t.materials.consumedArea}</th>
                    <th className="py-3 px-4 font-medium text-right">{t.materials.remainingArea}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EDE6]">
                  {inventory.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-3.5 px-4 font-medium text-[#141413]">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-3 h-3 border border-[#E5DFD5] inline-block shrink-0"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          <span>{item.panelName}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-[#5C564F]">{item.garmentName}</td>
                      <td className="py-3.5 px-3 text-[#5C564F]">
                        {t.fabrics[item.material]} · {item.lengthCm}×{item.widthCm} cm
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums text-right">
                        {item.totalAreaCm2} cm²
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums text-right text-[#A15C07]">
                        {item.reservedAreaCm2} cm²
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums text-right text-[#5C564F]">
                        {item.consumedAreaCm2} cm²
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-right font-medium text-[#1B6B4A]">
                        {item.remainingAreaCm2} cm²
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
