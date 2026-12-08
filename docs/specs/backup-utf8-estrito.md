# Codificação de arquivos de backup

Decodificar a seleção como UTF-8 estrito antes de interpretar o JSON.
Aceitar BOM inicial e texto válido com acentos. Bytes inválidos não
admitem substituição silenciosa: mostrar erro sem abrir confirmação
nem gravar planos, marcações ou anotações.

Mantêm-se o limite físico de 32 MB, validação de esquema e a regra
de que apenas a última seleção pode restaurar ou reportar uma falha.
