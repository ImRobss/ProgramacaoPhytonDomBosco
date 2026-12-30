import Link from 'next/link';
import { IconeLupaVazia } from '../components/admin/icones';
import { BOTAO_PRIMARIO, BOTAO_SECUNDARIO } from '../components/admin/ui';

export const metadata = { title: 'Página não encontrada · Admin' };

export default function NaoEncontrada() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center sm:py-24">
      <span className="flex size-16 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500">
        <IconeLupaVazia className="size-8" />
      </span>
      <p className="mt-6 text-sm font-semibold text-blue-600 dark:text-blue-400">
        Erro 404
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
        Página não encontrada
      </h1>
      <p className="mt-2 text-pretty text-zinc-500 dark:text-zinc-400">
        Esta vaga pode ter saído da coleta, ou foi descartada pelo classificador
        (as descartadas aparecem só na visão geral).
      </p>
      <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <Link href="/" className={BOTAO_PRIMARIO}>
          Ver as vagas
        </Link>
        <Link href="/visao-geral#descartadas" className={BOTAO_SECUNDARIO}>
          Ver descartadas
        </Link>
      </div>
    </div>
  );
}
