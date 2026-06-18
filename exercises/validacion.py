def _solo_digitos(numero):
    return isinstance(numero, str) and numero.isdigit()


def _provincia_valida(numero):
    prov = int(numero[:2])
    return 1 <= prov <= 24 or prov == 30


def _verificador_mod10(digitos):
    coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2]
    suma = 0
    for i in range(9):
        producto = int(digitos[i]) * coeficientes[i]
        if producto > 9:
            producto -= 9
        suma += producto
    return (10 - (suma % 10)) % 10


def _verificador_mod11_privada(digitos):
    coeficientes = [4, 3, 2, 7, 6, 5, 4, 3, 2]
    suma = sum(int(digitos[i]) * coeficientes[i] for i in range(9))
    residuo = suma % 11
    if residuo == 0:
        return 0
    resultado = 11 - residuo
    if resultado == 10:
        return -1
    return resultado


def _verificador_mod11_publica(digitos):
    coeficientes = [3, 2, 7, 6, 5, 4, 3, 2]
    suma = sum(int(digitos[i]) * coeficientes[i] for i in range(8))
    residuo = suma % 11
    if residuo == 0:
        return 0
    resultado = 11 - residuo
    if resultado == 10:
        return -1
    return resultado


def validar_cedula(numero):
    if not _solo_digitos(numero):
        return False
    if len(numero) != 10:
        return False
    if not _provincia_valida(numero):
        return False
    if int(numero[2]) > 5:
        return False
    return _verificador_mod10(numero) == int(numero[9])


def validar_ruc(numero):
    if not _solo_digitos(numero):
        return False
    if len(numero) != 13:
        return False
    if not _provincia_valida(numero):
        return False

    tercer = int(numero[2])

    if tercer <= 5:
        if not validar_cedula(numero[:10]):
            return False
        return int(numero[10:]) >= 1

    if tercer == 6:
        esperado = _verificador_mod11_publica(numero)
        if esperado == -1 or esperado != int(numero[8]):
            return False
        return int(numero[9:]) >= 1

    if tercer == 9:
        esperado = _verificador_mod11_privada(numero)
        if esperado == -1 or esperado != int(numero[9]):
            return False
        return int(numero[10:]) >= 1

    return False
