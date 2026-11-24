<?php
/**
 * Mapa de fases em trilha (esqueleto "formato de fases do projeto").
 * Entrada: $mapa = PhaseController::map($usuarioId)
 */
$n = count($mapa);
$nomeDificuldade = ['facil' => 'Fácil', 'medio' => 'Média', 'dificil' => 'Difícil'];
$fasesPorPagina = 5;

if ($n === 0): ?>
    <div class="trilha-vazia">Ainda não há fases cadastradas. Volte em breve!</div>
<?php return; endif;

$concluidas = count(array_filter($mapa, static fn($f) => $f['concluida']));
$paginas = array_chunk($mapa, $fasesPorPagina);
$paginaAtual = 0;
$indiceAtual = null;
foreach ($mapa as $i => $f) {
    if ($f['desbloqueada'] && !$f['concluida']) {
        $paginaAtual = intdiv($i, $fasesPorPagina);
        $indiceAtual = $i;
        break;
    }
}
$W = 640;
$passoY = 105;
$margemY = 60;
$curto = static function (string $t, int $max = 22): string {
    if (Http::len($t) <= $max) {
        return $t;
    }
    preg_match('/^.{' . ($max - 1) . '}/su', $t, $m);
    return ($m[0] ?? '') . '…';
};
?>
<div class="trilha">
    <div class="trilha-progresso">
        <?= $concluidas ?> de <?= $n ?> fases concluídas
        <span class="trilha-barra"><span style="width: <?= (int) round($concluidas / $n * 100) ?>%"></span></span>
    </div>

    <div class="trilha-janela">
        <div class="trilha-faixa">
            <?php foreach ($paginas as $pagina => $fases): ?>
                <?php
                $inicio = $pagina * $fasesPorPagina;
                $H = $margemY * 2 + (count($fases) - 1) * $passoY;
                $pontos = [];
                foreach ($fases as $i => $f) {
                    $pontos[$i] = [
                        (int) round($W / 2 + 210 * sin(($inicio + $i) * 0.85)),
                        $margemY + $i * $passoY,
                    ];
                }
                ?>
                <section class="trilha-pagina"
                         aria-label="Fases <?= $inicio + 1 ?> a <?= min($inicio + count($fases), $n) ?>"
                         aria-hidden="<?= $pagina === $paginaAtual ? 'false' : 'true' ?>"
                         <?= $pagina === $paginaAtual ? '' : 'inert' ?>>
                    <svg viewBox="0 0 <?= $W ?> <?= $H ?>" role="group" aria-label="Mapa de fases">
                        <?php for ($i = 1; $i < count($fases); $i++): ?>
                            <line class="trilha-linha <?= $fases[$i - 1]['concluida'] ? 'done' : '' ?>"
                                  x1="<?= $pontos[$i - 1][0] ?>" y1="<?= $pontos[$i - 1][1] ?>"
                                  x2="<?= $pontos[$i][0] ?>" y2="<?= $pontos[$i][1] ?>"></line>
                        <?php endfor; ?>

                        <?php foreach ($fases as $i => $f):
                            [$cx, $cy] = $pontos[$i];
                            $indiceGlobal = $inicio + $i;
                            $estado = 'bloqueada';
                            if ($f['concluida']) {
                                $estado = 'concluida';
                            } elseif ($f['desbloqueada']) {
                                $estado = $indiceGlobal === $indiceAtual ? 'atual' : 'liberada';
                            }
                            $dica = 'Fase ' . $f['ordem'] . ' — ' . $f['nome'] . ' (' . ($nomeDificuldade[$f['dificuldade']] ?? $f['dificuldade'])
                                  . ') · +' . $f['xp_recompensa'] . ' XP · +' . $f['pontos_recompensa'] . ' pts'
                                  . ($f['concluida'] ? ' · concluída' : (!$f['desbloqueada'] ? ' · bloqueada' : ''));
                            $tag = $f['desbloqueada'] ? 'a' : 'g';
                            $href = $f['desbloqueada'] ? ' href="/fase?id=' . (int) $f['id'] . '"' : '';
                        ?>
                            <<?= $tag ?> class="node <?= $estado ?>"<?= $href ?>>
                                <title><?= Http::e($dica) ?></title>
                                <rect x="<?= $cx - 28 ?>" y="<?= $cy - 28 ?>" width="56" height="56" rx="10"></rect>
                                <text class="num" x="<?= $cx ?>" y="<?= $cy ?>" dy=".35em"><?= $f['concluida'] ? '✔' : (int) $f['ordem'] ?></text>
                                <text class="label" x="<?= $cx ?>" y="<?= $cy + 48 ?>"><?= Http::e($curto($f['nome'])) ?></text>
                                <?php if ($indiceGlobal === 0): ?><text class="inicio" x="<?= $cx ?>" y="<?= $cy - 38 ?>">INÍCIO</text><?php endif; ?>
                                <?php if ($indiceGlobal === $indiceAtual): ?><text class="aqui" x="<?= $cx + 44 ?>" y="<?= $cy ?>" dy=".35em">◀ jogar</text><?php endif; ?>
                            </<?= $tag ?>>
                        <?php endforeach; ?>
                    </svg>
                </section>
            <?php endforeach; ?>
        </div>
    </div>

    <?php if (count($paginas) > 1): ?>
        <nav class="trilha-controles" aria-label="Navegação entre fases">
            <button type="button" class="trilha-seta" data-direcao="-1" aria-label="Ver fases anteriores" disabled>
                <img src="/assets/img/seta-esquerda2.png" alt="" width="40" height="20">
            </button>
            <span class="trilha-indicador" aria-live="polite" aria-atomic="true"></span>
            <button type="button" class="trilha-seta" data-direcao="1" aria-label="Ver próximas fases">
                <img src="/assets/img/seta-direita.png" alt="" width="40" height="20">
            </button>
        </nav>
        <script>
            (() => {
                const trilha = document.currentScript.closest(".trilha");
                const faixa = trilha.querySelector(".trilha-faixa");
                const paginas = [...faixa.querySelectorAll(".trilha-pagina")];
                const controles = trilha.querySelector(".trilha-controles");
                const indicador = controles.querySelector(".trilha-indicador");
                const botoes = [...controles.querySelectorAll(".trilha-seta")];
                let paginaAtual = <?= (int) $paginaAtual ?>;

                const mostrarPagina = (indice) => {
                    paginaAtual = Math.max(0, Math.min(indice, paginas.length - 1));
                    faixa.style.transform = `translateX(-${paginaAtual * 100}%)`;
                    paginas.forEach((pagina, i) => {
                        const ativa = i === paginaAtual;
                        pagina.setAttribute("aria-hidden", String(!ativa));
                        pagina.toggleAttribute("inert", !ativa);
                    });
                    indicador.textContent = `${paginaAtual + 1} / ${paginas.length}`;
                    botoes[0].disabled = paginaAtual === 0;
                    botoes[1].disabled = paginaAtual === paginas.length - 1;
                };

                botoes.forEach((botao) => {
                    botao.addEventListener("click", () => {
                        mostrarPagina(paginaAtual + Number(botao.dataset.direcao));
                    });
                });
                mostrarPagina(paginaAtual);
            })();
        </script>
    <?php endif; ?>
</div>
