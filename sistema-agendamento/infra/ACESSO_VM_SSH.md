# Acesso SSH à VM compartilhada (agendamento e demais serviços)

Documentação de **como entrar** na VM. Rotina de deploy: [DEPLOY_VM_COMPARTILHADA.md](./DEPLOY_VM_COMPARTILHADA.md).

| Item | Valor |
|------|--------|
| IP público | `163.176.58.89` |
| Usuário | `ubuntu` |
| Clone Git na VM | `~/brmasso` |
| Agendamento | `~/brmasso/sistema-agendamento` |

---

## Chave SSH (sua máquina — não commitar)

A pasta `acesso vm/` na raiz do repositório **local** contém a chave privada. Ela já está no `.gitignore` do Git — **nunca** faça `git add` de `.key`, `.ppk` ou zip de acesso.

Arquivo usado no Mac/Linux: `acesso vm/ssh-key-2026-04-01.key`

```bash
chmod 600 "acesso vm/ssh-key-2026-04-01.key"
ssh -i "acesso vm/ssh-key-2026-04-01.key" ubuntu@163.176.58.89
```

- Use o **`.key`**, não o `.pub` nem o `.ppk` (WinSCP/PuTTY: importe a chave ou converta com PuTTYgen).
- O caminho tem **espaço** (`acesso vm`) — mantenha aspas no `-i`.

---

## Problemas comuns

**Permission denied (publickey)**  
- `chmod 600` na chave privada.  
- Usuário deve ser `ubuntu` (não `root`).

**Timeout na conexão**  
- No Oracle Cloud, confira se a **Security List** da subnet libera **TCP 22** para o seu IP atual.

**Deploy com código diferente do GitHub**  
- Entrar na VM e usar `git pull` em `~/brmasso` — evite só `scp` sem alinhar o `git` (ver guia de deploy).