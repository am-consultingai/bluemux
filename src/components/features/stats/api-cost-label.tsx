import { Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface IApiCostLabelProps {
  className?: string;
}

const ApiCostLabel = ({ className }: IApiCostLabelProps) => {
  const t = useTranslations('common');

  return (
    <Tooltip>
      <TooltipTrigger
        className={cn('inline-flex cursor-help items-center gap-1 text-[10px] text-muted-foreground/70', className)}
      >
        {t('apiEquivalent')}
        <Info className="h-2.5 w-2.5" />
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{t('apiEquivalentHint')}</TooltipContent>
    </Tooltip>
  );
};

export default ApiCostLabel;
